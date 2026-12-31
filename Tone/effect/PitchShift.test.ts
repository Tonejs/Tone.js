import { expect } from "chai";

import { BasicTests } from "../../test/helper/Basic.js";
import { CompareToFile } from "../../test/helper/CompareToFile.js";
import { EffectTests } from "../../test/helper/EffectTests.js";
import { Offline } from "../../test/helper/Offline.js";
import { intervalToFrequencyRatio } from "../core/type/Conversions.js";
import { Oscillator } from "../source/oscillator/Oscillator.js";
import { PitchShift } from "./PitchShift.js";

describe("PitchShift", () => {
	BasicTests(PitchShift);
	EffectTests(PitchShift);

	it("matches a file", () => {
		return CompareToFile(
			() => {
				const pitchShift = new PitchShift(4).toDestination();
				const osc = new Oscillator()
					.toDestination()
					.connect(pitchShift);
				osc.start(0);
			},
			"pitchShift.wav",
			0.3
		);
	});

	context("Pitch", () => {
		[-12, -1, 1].forEach((pitch) => {
			it(`plays the input forwards when shifted by ${pitch}`, async () => {
				const buffer = await Offline(() => {
					const pitchShift = new PitchShift(pitch).toDestination();
					new Oscillator(110, "sawtooth")
						.connect(pitchShift)
						.start(0);
				}, 1);
				// a sawtooth rises most of the time, reversed it mostly falls
				const samples = buffer.toArray()[0].slice(0.2 * 44100);
				const rising = samples.filter(
					(sample, i) => i > 0 && sample > samples[i - 1]
				);
				expect(rising.length / samples.length).to.be.greaterThan(0.7);
			});
		});

		[-5, 5].forEach((pitch) => {
			it(`shifts the frequency by ${pitch} semitones`, async () => {
				const buffer = await Offline(() => {
					const pitchShift = new PitchShift(pitch).toDestination();
					new Oscillator(220).connect(pitchShift).start(0);
				}, 2.2);
				const samples = buffer.toArray()[0].slice(0.2 * 44100);
				const cycles = samples.filter(
					(sample, i) => i > 0 && samples[i - 1] < 0 && sample >= 0
				).length;
				const frequency = cycles / (samples.length / 44100);
				expect(frequency).to.be.closeTo(
					220 * intervalToFrequencyRatio(pitch),
					4
				);
			});
		});
	});

	context("API", () => {
		it("can pass in options in the constructor", () => {
			const pitchShift = new PitchShift({
				windowSize: 0.2,
				pitch: 2,
			});
			expect(pitchShift.windowSize).to.be.closeTo(0.2, 0.01);
			expect(pitchShift.pitch).to.be.closeTo(2, 0.01);
			pitchShift.dispose();
		});

		it("can set positive and negative pitches", () => {
			const pitchShift = new PitchShift();
			pitchShift.pitch = 2;
			expect(pitchShift.pitch).to.be.equal(2);
			pitchShift.pitch = -2;
			expect(pitchShift.pitch).to.be.equal(-2);
			pitchShift.pitch = -4.5;
			expect(pitchShift.pitch).to.be.equal(-4.5);
			pitchShift.dispose();
		});

		it("can get/set the options", () => {
			const pitchShift = new PitchShift();
			pitchShift.set({
				windowSize: 0.4,
			});
			expect(pitchShift.get().windowSize).to.be.closeTo(0.4, 0.01);
			pitchShift.dispose();
		});

		it("can set set the feedback and delay times", () => {
			const pitchShift = new PitchShift({
				delayTime: "4n",
				feedback: 0.3,
			});
			expect(pitchShift.delayTime.value).to.be.closeTo(
				pitchShift.toSeconds("4n"),
				0.01
			);
			expect(pitchShift.feedback.value).to.be.closeTo(0.3, 0.01);
			pitchShift.delayTime.value = 0.2;
			expect(pitchShift.delayTime.value).to.be.closeTo(0.2, 0.01);
			pitchShift.dispose();
		});
	});
});
