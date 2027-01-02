import { expect } from "chai";

import { BasicTests } from "../../test/helper/Basic.js";
import { CompareToFile } from "../../test/helper/CompareToFile.js";
import { EffectTests } from "../../test/helper/EffectTests.js";
import { Offline } from "../../test/helper/Offline.js";
import { Oscillator } from "../source/oscillator/Oscillator.js";
import { PingPongDelay } from "./PingPongDelay.js";

describe("PingPongDelay", () => {
	BasicTests(PingPongDelay);
	EffectTests(PingPongDelay, 0.01);

	it("matches a file", () => {
		return CompareToFile(
			() => {
				const delay = new PingPongDelay(0.2, 0.8).toDestination();
				const pulse = new Oscillator().connect(delay);
				pulse.start(0).stop(0.1);
			},
			"pingPongDelay.wav",
			0.2
		);
	});

	it("can have a delayTime greater than the default maxDelay", async () => {
		const buffer = await Offline(
			() => {
				const delay = new PingPongDelay(1.5, 0).toDestination();
				new Oscillator().connect(delay).start(0);
			},
			3.1,
			2
		);
		const [left, right] = buffer.toArray() as Float32Array[];
		const firstSound = (channel: Float32Array) =>
			channel.findIndex((value) => Math.abs(value) > 1e-3) /
			buffer.sampleRate;
		expect(firstSound(left)).to.be.closeTo(1.5, 0.01);
		expect(firstSound(right)).to.be.closeTo(3, 0.01);
	});

	context("API", () => {
		it("can pass in options in the constructor", () => {
			const pingPong = new PingPongDelay({
				delayTime: 0.2,
			});
			expect(pingPong.delayTime.value).to.be.closeTo(0.2, 0.01);
			pingPong.dispose();
		});

		it("can get/set the options", () => {
			const pingPong = new PingPongDelay();
			pingPong.set({
				delayTime: 0.21,
			});
			expect(pingPong.get().delayTime).to.be.closeTo(0.21, 0.01);
			pingPong.dispose();
		});
	});
});
