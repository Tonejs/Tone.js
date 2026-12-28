import { expect } from "chai";

import { BasicTests } from "../../../test/helper/Basic.js";
import { Offline } from "../../../test/helper/Offline.js";
import { PassAudio } from "../../../test/helper/PassAudio.js";
import { OfflineContext } from "../../core/context/OfflineContext.js";
import { ToneAudioBuffer } from "../../core/context/ToneAudioBuffer.js";
import { BitCrusher } from "../../effect/BitCrusher.js";
import { Signal } from "../../signal/index.js";
import { ToneBufferSource } from "../../source/buffer/ToneBufferSource.js";
import { FeedbackCombFilter } from "./FeedbackCombFilter.js";

describe("FeedbackCombFilter", () => {
	BasicTests(FeedbackCombFilter);

	context("Comb Filtering", () => {
		it("can be constructed with an object", () => {
			const fbcf = new FeedbackCombFilter({
				delayTime: 0.2,
				resonance: 0.3,
			});
			expect(fbcf.delayTime.value).to.be.closeTo(0.2, 0.001);
			expect(fbcf.resonance.value).to.be.closeTo(0.3, 0.001);
			fbcf.dispose();
		});

		it("can be get and set through object", () => {
			const fbcf = new FeedbackCombFilter();
			fbcf.set({
				delayTime: 0.2,
				resonance: 0.3,
			});
			const values = fbcf.get();
			expect(values.delayTime).to.be.closeTo(0.2, 0.001);
			expect(values.resonance).to.be.closeTo(0.3, 0.001);
			fbcf.dispose();
		});

		it("passes the incoming signal through", () => {
			return PassAudio((input) => {
				const fbcf = new FeedbackCombFilter({
					delayTime: 0.0,
					resonance: 0,
				}).toDestination();
				input.connect(fbcf);
			});
		});

		it("can delay by the delayTime", async () => {
			const buffer = await Offline(() => {
				const fbcf = new FeedbackCombFilter({
					delayTime: 0.1,
					resonance: 0,
				}).toDestination();
				const sig = new Signal(0).connect(fbcf);
				sig.setValueAtTime(1, 0);
			}, 0.2);
			expect(buffer.getValueAtTime(0)).to.equal(0);
			expect(buffer.getValueAtTime(0.999)).to.equal(0);
			expect(buffer.getValueAtTime(0.101)).to.equal(1);
			expect(buffer.getValueAtTime(0.15)).to.equal(1);
		});

		it("can delay with feedback", async () => {
			const buffer = await Offline(() => {
				const fbcf = new FeedbackCombFilter({
					delayTime: 0.1,
					resonance: 0.5,
				}).toDestination();
				const sig = new Signal(0).connect(fbcf);
				sig.setValueAtTime(1, 0);
				sig.setValueAtTime(0, 0.1);
			}, 0.4);
			expect(buffer.getValueAtTime(0)).to.equal(0);
			expect(buffer.getValueAtTime(0.101)).to.equal(1);
			expect(buffer.getValueAtTime(0.201)).to.equal(0.5);
			expect(buffer.getValueAtTime(0.301)).to.equal(0.25);
		});

		it("keeps both channels active while nothing plays in a native context", async () => {
			// Uses a native OfflineAudioContext rather than the Offline() helper
			// because standardized-audio-context already defaults AudioWorkletNode
			// to channelCountMode "explicit", hiding the native-context bug (#1343)
			// where channel 1 stalls once no input source is actively playing.
			const context = new OfflineContext(
				new OfflineAudioContext(2, 0.3 * 44100, 44100)
			);
			const url = ToneAudioBuffer.fromArray([
				new Float32Array(2205).fill(0),
				new Float32Array(2205).fill(1),
			]);
			const fbcf = new FeedbackCombFilter({
				context,
				delayTime: 0.1,
				resonance: 0.5,
			}).toDestination();
			new ToneBufferSource({ context, url }).connect(fbcf).start(0);

			const rendered = await context.render();
			expect(
				rendered.getChannelData(0)[Math.floor(0.12 * 44100)]
			).to.equal(0);
			expect(
				rendered.getChannelData(1)[Math.floor(0.12 * 44100)]
			).to.equal(1);
			expect(
				rendered.getChannelData(0)[Math.floor(0.22 * 44100)]
			).to.equal(0);
			expect(
				rendered.getChannelData(1)[Math.floor(0.22 * 44100)]
			).to.equal(0.5);
		});
	});

	it("should be usable with the BitCrusher", (done) => {
		new FeedbackCombFilter();
		new BitCrusher(4);

		const handle = setTimeout(() => {
			window.onunhandledrejection = null;
			done();
		}, 100);

		window.onunhandledrejection = (event) => {
			done(event.reason);
			clearTimeout(handle);
		};
	});
});
