import { BaseContext } from "../../core/context/BaseContext.js";
import { Gain } from "../../core/context/Gain.js";
import {
	ToneAudioNode,
	ToneAudioNodeOptions,
} from "../../core/context/ToneAudioNode.js";
import { optionsFromArguments } from "../../core/util/Defaults.js";

export interface SoloOptions extends ToneAudioNodeOptions {
	solo: boolean;
}

/**
 * Solo lets you isolate a specific audio stream. When an instance is set to `solo=true`,
 * it will mute all other instances of Solo.
 * @example
 * const soloA = new Tone.Solo().toDestination();
 * const oscA = new Tone.Oscillator("C4", "sawtooth").connect(soloA);
 * const soloB = new Tone.Solo().toDestination();
 * const oscB = new Tone.Oscillator("E4", "square").connect(soloB);
 * soloA.solo = true;
 * // no audio will pass through soloB
 * @category Component
 */
export class Solo extends ToneAudioNode<SoloOptions> {
	readonly name: string = "Solo";

	readonly input: Gain;
	readonly output: Gain;

	/**
	 * @param solo If the connection should be initially solo'ed.
	 */
	constructor(solo?: boolean);
	constructor(options?: Partial<SoloOptions>);
	constructor() {
		const options = optionsFromArguments(Solo.getDefaults(), arguments, [
			"solo",
		]);
		super(options);

		this.input = this.output = new Gain({
			context: this.context,
		});

		this._allSolos.add(this);

		// set initially
		this.solo = options.solo;
	}

	static getDefaults(): SoloOptions {
		return Object.assign(ToneAudioNode.getDefaults(), {
			solo: false,
		});
	}

	/**
	 * Hold all of the solo'ed tracks belonging to a specific context
	 */
	private static _allSolos: WeakMap<BaseContext, Set<Solo>> = new WeakMap();

	/**
	 * Hold the currently solo'ed instance(s)
	 */
	private static _soloed: WeakMap<BaseContext, Set<Solo>> = new WeakMap();

	/**
	 * All Solo instances belonging to this context
	 */
	private get _allSolos(): Set<Solo> {
		let allSolos = Solo._allSolos.get(this.context);
		if (!allSolos) {
			allSolos = new Set();
			Solo._allSolos.set(this.context, allSolos);
		}
		return allSolos;
	}

	/**
	 * Currently soloed instances belonging to this context
	 */
	private get _soloed(): Set<Solo> {
		let soloed = Solo._soloed.get(this.context);
		if (!soloed) {
			soloed = new Set();
			Solo._soloed.set(this.context, soloed);
		}
		return soloed;
	}

	/**
	 * Isolates this instance and mutes all other instances of Solo.
	 * Only one instance can be soloed at a time. A soloed
	 * instance will report `solo=false` when another instance is soloed.
	 */
	get solo(): boolean {
		return this._isSoloed();
	}
	set solo(solo) {
		if (solo) {
			this._addSolo();
		} else {
			this._removeSolo();
		}
		this._allSolos.forEach((instance) => instance._updateSolo());
	}

	/**
	 * If the current instance is muted, i.e. another instance is soloed
	 */
	get muted(): boolean {
		return this.input.gain.value === 0;
	}

	/**
	 * Add this to the soloed array
	 */
	private _addSolo(): void {
		this._soloed.add(this);
	}

	/**
	 * Remove this from the soloed array
	 */
	private _removeSolo(): void {
		this._soloed.delete(this);
	}

	/**
	 * Is this on the soloed array
	 */
	private _isSoloed(): boolean {
		return this._soloed.has(this);
	}

	/**
	 * Returns true if no one is soloed
	 */
	private _noSolos(): boolean {
		return this._soloed.size === 0;
	}

	/**
	 * Solo the current instance and unsolo all other instances.
	 */
	private _updateSolo(): void {
		if (this._isSoloed()) {
			this.input.gain.value = 1;
		} else if (this._noSolos()) {
			// no one is soloed
			this.input.gain.value = 1;
		} else {
			this.input.gain.value = 0;
		}
	}

	dispose(): this {
		super.dispose();
		this._allSolos.delete(this);
		this._removeSolo();
		// unmute the remaining instances if this was the last soloed one
		this._allSolos.forEach((instance) => instance._updateSolo());
		return this;
	}
}
