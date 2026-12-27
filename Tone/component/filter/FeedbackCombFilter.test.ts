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

		it("keeps both channels in step while nothing plays in a native context", async () => {
			const rawContext = new OfflineAudioContext(2, 44100, 44100);
			const context = new OfflineContext(rawContext);
			const noise = Float32Array.from(
				{ length: 2205 },
				() => Math.random() * 2 - 1
			);
			const url = ToneAudioBuffer.fromArray([noise, noise]);
			const fbcf = new FeedbackCombFilter({
				context,
				delayTime: 0.1,
				resonance: 0.9,
			}).toDestination();
			const play = (time: number) =>
				new ToneBufferSource({ context, url })
					.connect(fbcf)
					.start(time);
			const first = play(0);
			// a source is only connected for as long as it plays
			rawContext.suspend(0.2).then(() => {
				first.disconnect();
				rawContext.resume();
			});
			rawContext.suspend(0.6).then(() => {
				play(0.6);
				rawContext.resume();
			});
			const rendered = await context.render();
			const left = rendered.getChannelData(0);
			const right = rendered.getChannelData(1);
			const difference = left.reduce(
				(max, sample, i) => Math.max(max, Math.abs(sample - right[i])),
				0
			);
			expect(Math.max(...left.subarray(0, 8820))).to.be.greaterThan(0);
			expect(difference).to.equal(0);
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
