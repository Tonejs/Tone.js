import { getContext } from "../Global.js";
import { Seconds, Ticks } from "../type/Units.js";
import { isDefined, isString } from "../util/TypeCheck.js";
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
		if (this._val instanceof TransportTimeClass) {
			return this._val.toTicks();
		}
		// "+" and "@" times are relative to the transport's current position,
		// unless they have a separate unit. valueOf sets "now" and "quantize".
		const hasSeparateUnit =
			isDefined(this._units) &&
			!["now", "quantize"].includes(this._units as string);
		const relative =
			isString(this._val) && !hasSeparateUnit
				? this._val.trim().match(/^([+@])(.+)/)
				: null;
		if (isDefined(this._val) && !relative) {
			return super.toTicks();
		}
		// read the transport's actual ticks instead of re-deriving them
		// from elapsed seconds at the current bpm, which ignores tempo changes.
		const transport = this.context.transport;
		if (relative && relative[1] === "@") {
			return transport.getTicksAtTime(
				transport.nextSubdivision(relative[2])
			);
		}
		const currentTicks = transport.getTicksAtTime(transport.now());
		const offset = relative
			? new TransportTimeClass(this.context, relative[2]).toTicks()
			: 0;
		if (offset < 0) {
			return currentTicks + offset;
		}
		// at least the next tick since the current one may already be
		// in the middle of being processed by the clock.
		return Math.max(currentTicks + offset, Math.ceil(currentTicks));
	}

	protected _getExpressions(): TimeExpression<Type> {
		const expressions = super._getExpressions();
		// Override the quantize ("@") handler so that it returns Transport time
		// instead of AudioContext time.
		expressions.quantize = {
			method: (capture: string): Type => {
				const quantTo = new TimeClass(this.context, capture).valueOf();
				const nextSubdivisionAudioTime =
					this.context.transport.nextSubdivision(quantTo);
				return this._secondsToUnits(
					this.context.transport.getSecondsAtTime(
						nextSubdivisionAudioTime
					)
				);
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
