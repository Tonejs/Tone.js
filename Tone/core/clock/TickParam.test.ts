import { expect } from "chai";

import { BasicTests, testAudioContext } from "../../../test/helper/Basic.js";
import { Offline } from "../../../test/helper/Offline.js";
import { Context } from "../context/Context.js";
import { TickParam } from "./TickParam.js";

describe("TickParam", () => {
	// sanity checks
	BasicTests(TickParam, {
		context: testAudioContext,
		param: testAudioContext.createOscillator().frequency,
	});

	it("retains lookAhead for a suspended tick parameter", async () => {
		const context = new Context({ lookAhead: 0.2 });
		await context.rawContext.suspend(0);
		expect(context.state).to.equal("suspended");
		const param = new TickParam({
			context,
			param: context.createGain().gain,
			value: 100,
		});
		const frozen = context.immediate();
		param.value = 50;
		expect(param.value).to.equal(50);
		expect(param.getValueAtTime(frozen)).to.equal(100);
		expect(param.getValueAtTime(context.now())).to.equal(50);
		param.value = 200;
		expect(param.value).to.equal(200);
		expect(param.getValueAtTime(frozen)).to.equal(100);
		expect(param.getValueAtTime(context.now())).to.equal(200);
		param.dispose();
		context.dispose();
		await context.close();
	});

	context("getTimeOfTick", () => {
		it("returns the ramp start time when tick is within epsilon below it", async () => {
			await Offline((context) => {
				const param = new TickParam({
					context,
					param: context.createOscillator().frequency,
					value: 10,
				});
				// 10 ticks at t=1, ramping down to 0 Hz at t=2 (15 ticks)
				param.setValueAtTime(10, 1);
				param.linearRampToValueAtTime(0, 2);
				expect(param.getTimeOfTick(10 - 1e-7)).to.be.closeTo(1, 1e-6);
				expect(param.getTimeOfTick(10 + 1e-7)).to.be.closeTo(1, 1e-6);
				param.dispose();
			});
		});

		it("does not return NaN at the end of a downward ramp to zero", async () => {
			await Offline((context) => {
				const param = new TickParam({
					context,
					multiplier: 192,
					param: context.createOscillator().frequency,
					units: "bpm",
					value: 67,
				});
				param.setValueAtTime(67, 0.1);
				param.linearRampToValueAtTime(0, 0.4);
				const endTicks = param.getTicksAtTime(0.4);
				expect(param.getTimeOfTick(endTicks)).to.be.closeTo(0.4, 1e-6);
				expect(param.getTimeOfTick(endTicks - 1e-7)).to.be.closeTo(
					0.4,
					1e-6
				);
				param.dispose();
			});
		});
	});
});
