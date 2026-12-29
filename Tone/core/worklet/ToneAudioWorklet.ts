import {
	ToneAudioNode,
	ToneAudioNodeOptions,
} from "../context/ToneAudioNode.js";
import { noOp } from "../util/Interface.js";
import { getWorkletGlobalScope } from "./WorkletGlobalScope.js";

export interface ToneAudioWorkletOptions extends ToneAudioNodeOptions {
	workletOptions?: Partial<AudioWorkletNodeOptions>;
}
export abstract class ToneAudioWorklet<
	Options extends ToneAudioWorkletOptions,
> extends ToneAudioNode<Options> {
	readonly name: string = "ToneAudioWorklet";

	/**
	 * The processing node
	 */
	protected _worklet!: AudioWorkletNode;

	/**
	 * A dummy gain node to create a dummy audio param from
	 */
	private _dummyGain: GainNode;

	/**
	 * A dummy audio param to use when creating Params
	 */
	protected _dummyParam: AudioParam;

	/**
	 * The constructor options for the node. The number of channels is fixed, as
	 * in standardized-audio-context, so that a processor which keeps a state per
	 * channel does not lose channels while nothing is playing.
	 */
	protected workletOptions: Partial<AudioWorkletNodeOptions> = {
		channelCountMode: "explicit",
	};

	/**
	 * Get the name of the audio worklet
	 */
	protected abstract _audioWorkletName(): string;

	/**
	 * Invoked when the module is loaded and the node is created
	 */
	protected abstract onReady(node: AudioWorkletNode): void;

	/**
	 * Callback which is invoked when there is an error in the processing
	 */
	onprocessorerror: (e: string) => void = noOp;

	constructor(options: Options) {
		super(options);

		const blobUrl = URL.createObjectURL(
			new Blob([getWorkletGlobalScope()], { type: "text/javascript" })
		);
		const name = this._audioWorkletName();

		this._dummyGain = this.context.createGain();
		this._dummyParam = this._dummyGain.gain;

		// Register the processor
		let workletPromise = ToneAudioWorklet._workletPromises.get(
			this.context
		);

		if (options.workletOptions) {
			this.workletOptions = Object.assign(
				{},
				this.workletOptions,
				options.workletOptions
			);
		}

		if (workletPromise === undefined) {
			workletPromise = this.context.addAudioWorkletModule(blobUrl);

			ToneAudioWorklet._workletPromises.set(this.context, workletPromise);
		}

		workletPromise.then(() => {
			// create the worklet when it's read
			if (!this.disposed) {
				this._worklet = this.context.createAudioWorkletNode(
					name,
					this.workletOptions
				);
				this._worklet.onprocessorerror = (e) =>
					this.onprocessorerror((e as ErrorEvent).message);
				this.onReady(this._worklet);
			}
		});
	}

	private static _workletPromises = new WeakMap<any, Promise<void>>();

	dispose(): this {
		super.dispose();
		this._dummyGain.disconnect();
		this._worklet?.port.postMessage("dispose");
		this._worklet?.disconnect();
		return this;
	}
}
