import { getContext } from "../Global.js";
import { Seconds, Ticks } from "../type/Units.js";
import { ceil } from "../util/Math.js";
import { isDefined } from "../util/TypeCheck.js";
import { TimeClass } from "./Time.js";
import { TimeBaseUnit, TimeExpression, TimeValue } from "./TimeBase.js";

/**
 * TransportTime is a time along the Transport's
 * timeline. It is similar to Tone.Time, but instead of evaluating
 * against the AudioContext's clock, it is evaluated against
 * the Transport's position. See [TransportTime wiki](https://github.com/Tonejs/Tone.js/wiki/TransportTime).
 * @category Unit
 */
export class TransportTimeClass<
	Type extends Seconds | Ticks = Seconds,
> extends TimeClass<Type> {
	readonly name: string = "TransportTime";

	/**
	 * Return the current time in whichever context is relevant
	 */
	protected _now(): Type {
		return this.context.transport.seconds as Type;
	}

	/**
	 * Return the time in ticks.
	 */
	toTicks(): Ticks {
		const transport = this.context.transport;
		if (!isDefined(this._val)) {
			// read the transport's actual current tick instead of re-deriving it
			// from elapsed seconds at the current bpm, which ignores tempo changes.
			// round up to the next tick since the current one may already be
			// in the middle of being processed by the clock.
			return ceil(transport.getTicksAtTime(transport.now()));
		}
		const matched = this._matchExpression();
		if (matched?.unit === "quantize") {
			if (transport.state !== "started") {
				return 0;
			}
			return transport.getTicksAtTime(
				transport.nextSubdivision(matched.captures[0])
			);
		}
		if (matched?.unit === "now") {
			const currentTicks = transport.getTicksAtTime(transport.now());
			const offset = new TransportTimeClass(
				this.context,
				matched.captures[0]
			).toTicks();
			if (offset < 0) {
				return currentTicks + offset;
			}
			// at least the next tick since the current one may already be
			// in the middle of being processed by the clock.
			return Math.max(currentTicks + offset, ceil(currentTicks));
		}
		return super.toTicks();
	}

	/**
	 * Return the transport's position at the given AudioContext time in this
	 * class's units (seconds for TransportTime, ticks for Ticks).
	 */
	protected _getTransportTimeAt(time: Seconds): Type {
		return this.context.transport.getSecondsAtTime(time) as Type;
	}

	protected _getExpressions(): TimeExpression<Type> {
		const expressions = super._getExpressions();
		// Override the quantize ("@") handler so that it returns Transport time
		// instead of AudioContext time.
		expressions.quantize = {
			method: (capture: string): Type => {
				if (this.context.transport.state !== "started") {
					return 0 as Type;
				}
				const nextSubdivisionAudioTime =
					this.context.transport.nextSubdivision(capture);
				return this._getTransportTimeAt(nextSubdivisionAudioTime);
			},
			regexp: /^@(.+)/,
		};
		return expressions;
	}
}

/**
 * TransportTime is a time along the Transport's
 * timeline. It is similar to Tone.Time, but instead of evaluating
 * against the AudioContext's clock, it is evaluated against
 * the Transport's position. See [TransportTime wiki](https://github.com/Tonejs/Tone.js/wiki/TransportTime).
 * @category Unit
 */
export function TransportTime(
	value?: TimeValue,
	units?: TimeBaseUnit
): TransportTimeClass {
	return new TransportTimeClass(getContext(), value, units);
}
