import { expect } from "chai";

import { BasicTests } from "../../../test/helper/Basic.js";
import { Offline } from "../../../test/helper/Offline.js";
import { PassAudio } from "../../../test/helper/PassAudio.js";
import { gainToDb } from "../../core/type/Conversions.js";
import { Decibels, Hertz } from "../../core/type/Units.js";
import { Oscillator } from "../../source/oscillator/Oscillator.js";
import { EQ3 } from "./EQ3.js";

describe("EQ3", () => {
	BasicTests(EQ3);

	context("EQing", () => {
		it("can be constructed with an object", () => {
			const eq3 = new EQ3({
				high: -10,
				highFrequency: 2700,
				low: -8,
				lowFrequency: 500,
				mid: -9,
			});
			expect(eq3.low.value).to.be.closeTo(-8, 0.1);
			expect(eq3.mid.value).to.be.closeTo(-9, 0.1);
			expect(eq3.high.value).to.be.closeTo(-10, 0.1);
			expect(eq3.lowFrequency.value).to.be.closeTo(500, 0.01);
			expect(eq3.highFrequency.value).to.be.closeTo(2700, 0.01);
			eq3.dispose();
		});

		it("can be get and set through object", () => {
			const eq3 = new EQ3();
			eq3.set({
				high: -4,
				lowFrequency: 250,
			});
			expect(eq3.get().high).to.be.closeTo(-4, 0.1);
			expect(eq3.get().lowFrequency).to.be.closeTo(250, 0.01);
			eq3.dispose();
		});

		it("passes the incoming signal through", () => {
			return PassAudio((input) => {
				const eq3 = new EQ3({
					high: 12,
					low: -20,
				}).toDestination();
				input.connect(eq3);
			});
		});

		/**
		 * The level of a sine wave of the given frequency after the EQ
		 */
		async function getLevel(
			frequency: Hertz,
			low: Decibels,
			mid: Decibels,
			high: Decibels
		): Promise<Decibels> {
			const buffer = await Offline(() => {
				const eq3 = new EQ3(low, mid, high).toDestination();
				new Oscillator(frequency).connect(eq3).start(0);
			}, 0.3);
			return gainToDb(Math.max(...buffer.toArray()[0].slice(-4410)));
		}

		it("does not change the sound when all of the bands are at 0dB", async () => {
			for (const frequency of [50, 200, 400, 1000, 2500, 5000, 10000]) {
				const level = await getLevel(frequency, 0, 0, 0);
				expect(level, `${frequency}hz`).to.be.closeTo(0, 1);
			}
		});

		it("goes from the level of one band to the next one without a dip", async () => {
			for (const frequency of [50, 200, 400, 1000]) {
				const level = await getLevel(frequency, 6, 0, 0);
				expect(level, `${frequency}hz`).to.be.within(-1, 7);
			}
			for (const frequency of [1000, 2500, 5000, 10000]) {
				const level = await getLevel(frequency, 0, 0, 6);
				expect(level, `${frequency}hz`).to.be.within(-1, 7);
			}
		});

		it.skip("passes the incoming stereo signal through", () => {
			// return PassAudioStereo(function(input){
			// 	var eq3 = new EQ3({
			// 		"mid" : -2,
			// 		"high" : 2
			// 	}).toDestination();
			// 	input.connect(eq3);
			// });
		});
	});
});
