import { BaseContext } from "../context/BaseContext.js";
import { TicksClass } from "../type/Ticks.js";
import { Seconds, Ticks, Time } from "../type/Units.js";
import { GT, GTE, LT } from "../util/Math.js";
import type { TransportInstance as Transport } from "./Transport.js";
import { TransportEvent, TransportEventOptions } from "./TransportEvent.js";

interface TransportRepeatEventOptions extends TransportEventOptions {
	interval: Ticks;
	duration: Ticks;
}

/**
 * TransportRepeatEvent is an internal class used by Tone.Transport
 * to schedule repeat events. This class should not be instantiated directly.
 */
export class TransportRepeatEvent extends TransportEvent {
	/**
	 * When the event should stop repeating
	 */
	private duration: Ticks;

	/**
	 * The interval of the repeated event
	 */
	private _interval: Ticks;

	/**
	 * The ID of the current timeline event
	 */
	private _currentId = -1;

	/**
	 * The ID of the next timeline event
	 */
	private _nextId = -1;

	/**
	 * The index of the next repeat event to schedule
	 */
	private _nextStep = 0;

	/**
	 * a reference to the bound start method
	 */
	private _boundRestart = this._restart.bind(this);

	/**
	 * The audio context belonging to this event
	 */
	protected context: BaseContext;

	/**
	 * @param transport The transport object which the event belongs to
	 */
	constructor(
		transport: Transport,
		opts: Partial<TransportRepeatEventOptions>
	) {
		super(transport, opts);

		const options = Object.assign(TransportRepeatEvent.getDefaults(), opts);

		this.duration = options.duration;
		this._interval = options.interval;
		this.transport.on("start", this._boundRestart);
		this.transport.on("loopStart", this._boundRestart);
		this.transport.on("ticks", this._boundRestart);
		this.context = this.transport.context;
		this._restart();
	}

	/**
	 * The IDs of the currently scheduled occurrences on the Transport timeline.
	 */
	get scheduledIds(): number[] {
		return [this._currentId, this._nextId];
	}

	static getDefaults(): TransportRepeatEventOptions {
		return Object.assign({}, TransportEvent.getDefaults(), {
			duration: Infinity,
			interval: 1,
			once: false,
		});
	}

	/**
	 * Invoke the callback. Returns the tick time which
	 * the next event should be scheduled at.
	 * @param  time  The AudioContext time in seconds of the event
	 */
	invoke(time: Seconds): void {
		// create more events if necessary
		this._createEvents();
		// the inner scheduleOnce event already applied the sub-tick remainder
		super.invoke(time, this._remainderTime);
	}

	/**
	 * Compute the tick time of a repeat step without cumulative drift
	 */
	private _tickAtStep(step: number): Ticks {
		return this._floatTime + step * this._interval;
	}

	/**
	 * Create an event on the transport at the given tick
	 */
	private _createEvent(tick: Ticks): number {
		if (LT(tick, this._floatTime + this.duration)) {
			return this.transport.scheduleOnce(
				this.invoke.bind(this),
				new TicksClass(this.context, tick)
			);
		}
		return -1;
	}

	/**
	 * Push more events onto the timeline to keep up with the position of the timeline
	 */
	private _createEvents(): void {
		const nextTick = this._tickAtStep(this._nextStep + 1);
		// if the next tick is within the bounds set by "duration"
		if (LT(nextTick, this._floatTime + this.duration)) {
			this._nextStep += 1;
			this._currentId = this._nextId;
			this._nextId = this.transport.scheduleOnce(
				this.invoke.bind(this),
				new TicksClass(this.context, nextTick)
			);
		}
	}

	/**
	 * Re-compute the events when the transport time has changed from a start/ticks/loopStart event
	 */
	private _restart(time?: Time): void {
		this.transport.clear(this._currentId);
		this.transport.clear(this._nextId);
		// start at the first event
		this._nextStep = 0;
		const ticks = this.transport.getTicksAtTime(time);
		if (GT(ticks, this._floatTime)) {
			// the event is not being scheduled from the beginning and should be offset
			this._nextStep = Math.ceil(
				(ticks - this._floatTime) / this._interval
			);
			// Apply epsilon tolerance in tick units so large intervals don't scale EPSILON.
			if (
				this._nextStep > 0 &&
				GTE(this._tickAtStep(this._nextStep - 1), ticks)
			) {
				this._nextStep -= 1;
			}
		}
		this._currentId = this._createEvent(this._tickAtStep(this._nextStep));
		this._nextStep += 1;
		this._nextId = this._createEvent(this._tickAtStep(this._nextStep));
	}

	/**
	 * Clean up
	 */
	dispose(): this {
		super.dispose();
		this.transport.clear(this._currentId);
		this.transport.clear(this._nextId);
		this.transport.off("start", this._boundRestart);
		this.transport.off("loopStart", this._boundRestart);
		this.transport.off("ticks", this._boundRestart);
		return this;
	}
}
