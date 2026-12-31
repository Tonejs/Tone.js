import { dbToGain, gainToDb } from "../../core/type/Conversions.js";
import { NormalRange } from "../../core/type/Units.js";
import { warn } from "../../core/util/Debug.js";
import { optionsFromArguments } from "../../core/util/Defaults.js";
import { Analyser } from "./Analyser.js";
import { MeterBase, MeterBaseOptions } from "./MeterBase.js";

export interface MeterOptions<ChannelCount extends number>
	extends MeterBaseOptions {
	smoothing: NormalRange;
	normalRange: boolean;
	channelCount: ChannelCount;
}

/**
 * Meter gets the [RMS](https://en.wikipedia.org/wiki/Root_mean_square)
 * of an input signal with {@link getValue} and the sample peak with {@link getPeak}.
 * Set {@link normalRange} to `true` for linear amplitude instead of decibels.
 * See an example using a graphical display
 * [here](https://tonejs.github.io/examples/meter).
 * @see {@link DCMeter}.
 *
 * @example
 * const meter = new Tone.Meter();
 * const mic = new Tone.UserMedia();
 * mic.open();
 * // connect mic to the meter
 * mic.connect(meter);
 * // the current level of the mic
 * setInterval(() => console.log(meter.getValue()), 100);
 * @category Component
 */
export class Meter<ChannelCount extends number = 1> extends MeterBase<
	MeterOptions<ChannelCount>,
	ChannelCount
> {
	readonly name: string = "Meter";

	/**
	 * Return linear amplitude instead of decibels. A gain of 1 corresponds to 0 dB.
	 */
	normalRange: boolean;

	/**
	 * A value from between 0 and 1 where 0 represents no time averaging with the last analysis frame.
	 */
	smoothing: number;

	/**
	 * The previous frame's value for each channel.
	 */
	private _rms: number[];

	/**
	 * @param smoothing The amount of smoothing applied between frames.
	 */
	constructor(smoothing?: NormalRange);
	constructor(options?: Partial<MeterOptions<ChannelCount>>);
	constructor() {
		const options = optionsFromArguments(Meter.getDefaults(), arguments, [
			"smoothing",
		]);
		super(options);

		this.input =
			this.output =
			this._analyser =
				new Analyser({
					context: this.context,
					size: 256,
					type: "waveform",
					channels: options.channelCount as ChannelCount,
				});

		this.smoothing = options.smoothing;
		this.normalRange = options.normalRange;
		this._rms = new Array(options.channelCount);
		this._rms.fill(0);
	}

	static getDefaults(): MeterOptions<1> {
		return Object.assign(MeterBase.getDefaults(), {
			smoothing: 0.8,
			normalRange: false,
			channelCount: 1 as const,
		});
	}

	/**
	 * Use {@link getValue} instead. For the previous getValue behavior, use DCMeter.
	 * @deprecated
	 */
	getLevel(): number | number[] {
		warn("'getLevel' has been changed to 'getValue'");
		return this.getValue();
	}

	/**
	 * Below this threshold, stop smoothing.
	 */
	private minValue = dbToGain(-100);

	/**
	 * Get the current value of the incoming signal.
	 * Output is in decibels when {@link normalRange} is `false`.
	 * If {@link channels} = 1, then the output is a single number
	 * representing the value of the input signal. When {@link channels} > 1,
	 * then each channel is returned as a value in a number array.
	 */
	getValue(): ChannelCount extends 1 ? number : number[] {
		const aValues = this._analyser.getValue();
		const channelValues =
			this.channels === 1
				? [aValues as Float32Array]
				: (aValues as Float32Array[]);
		const vals = channelValues.map((values, channel) => {
			const totalSquared = values.reduce(
				(total, current) => total + current * current,
				0
			);
			const rms = Math.sqrt(totalSquared / values.length);
			if (rms < this.minValue) {
				this._rms[channel] = 0;
			} else {
				// the rms can only fall at the rate of the smoothing
				// but can jump up instantly
				this._rms[channel] = Math.max(
					rms,
					this._rms[channel] * this.smoothing
				);
			}
			return this.normalRange
				? this._rms[channel]
				: gainToDb(this._rms[channel]);
		});
		if (this.channels === 1) {
			return vals[0] as ChannelCount extends 1 ? number : number[];
		} else {
			return vals as ChannelCount extends 1 ? number : number[];
		}
	}

	/**
	 * Get the largest absolute sample in the current waveform frame for each channel.
	 * Returns a number for mono or an array for multiple channels, in decibels
	 * unless {@link normalRange} is true. Linear peaks can exceed 1.
	 * This does not hold peaks between calls, estimate inter-sample peaks,
	 * or affect the smoothing of {@link getValue}.
	 */
	getPeak(): ChannelCount extends 1 ? number : number[] {
		const values = this._analyser.getValue();
		return (
			Array.isArray(values)
				? values.map((channel) => this._getPeak(channel))
				: this._getPeak(values)
		) as ChannelCount extends 1 ? number : number[];
	}

	private _getPeak(values: Float32Array): number {
		let peak = 0;
		for (let i = 0; i < values.length; i++) {
			peak = Math.max(peak, Math.abs(values[i]));
		}
		return this.normalRange ? peak : gainToDb(peak);
	}

	/**
	 * The number of channels of analysis.
	 */
	get channels(): ChannelCount {
		return this._analyser.channels;
	}

	dispose(): this {
		super.dispose();
		this._analyser.dispose();
		return this;
	}
}
