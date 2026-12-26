import { expect } from "chai";

import { BasicTests } from "../../test/helper/Basic.js";
import { CompareToFile } from "../../test/helper/CompareToFile.js";
import { Offline } from "../../test/helper/Offline.js";
import { OutputAudio } from "../../test/helper/OutputAudio.js";
import { SourceTests } from "../../test/helper/SourceTests.js";
import { Noise } from "./Noise.js";

describe("Noise", () => {
	// run the common tests
	BasicTests(Noise);
	SourceTests(Noise);

	it("matches a file", () => {
		return CompareToFile(
			() => {
				const noise = new Noise().toDestination();
				noise.start(0.1).stop(0.2);
			},
			"noise.wav",
			9
		);
	});

	context("Get/Set", () => {
		it("can be constructed with an options object", () => {
			const noise = new Noise({
				type: "brown",
			});
			expect(noise.type).to.equal("brown");
			noise.dispose();
		});

		it("can be disposed while started", () => {
			const noise = new Noise().toDestination();
			noise.start();
			noise.dispose();
		});

		it("can set the playbackRate in the constructor", () => {
			const noise = new Noise({
				playbackRate: 2,
			});
			expect(noise.playbackRate).to.equal(2);
			noise.dispose();
		});

		it("can set the playbackRate after the noise is started", () => {
			return OutputAudio(() => {
				const noise = new Noise().toDestination();
				noise.start();
				noise.playbackRate = 3;
				expect(noise.playbackRate).to.equal(3);
			});
		});
	});

	context("Fades", () => {
		it("can set the fade in/out", () => {
			const noise = new Noise({
				fadeIn: 0.1,
			});
			expect(noise.fadeIn).to.equal(0.1);
			expect(noise.fadeOut).to.equal(0);
			noise.start();
			noise.fadeIn = 0.2;
			noise.fadeOut = 0.1;
			expect(noise.fadeIn).to.equal(0.2);
			expect(noise.fadeOut).to.equal(0.1);
			noise.dispose();
		});
	});

	context("Type", () => {
		it("can be set to 3 noise types", () => {
			const noise = new Noise();
			const types = ["white", "brown", "pink"];
			types.forEach((type) => {
				// @ts-ignore
				noise.type = type;
				expect(noise.type).to.equal(type);
			});
			noise.dispose();
		});

		it("cant set invalid type", () => {
			const noise = new Noise();
			expect(() => {
				// @ts-ignore
				noise.type = "else";
			}).to.throw(Error);
			noise.dispose();
		});

		it("outputs white noise", () => {
			return OutputAudio(() => {
				const noise = new Noise("white");
				noise.toDestination();
				noise.start();
			});
		});

		it("outputs pink noise", () => {
			return OutputAudio(() => {
				const noise = new Noise("pink");
				noise.toDestination();
				noise.start();
			});
		});

		it("outputs brown noise", () => {
			return OutputAudio(() => {
				const noise = new Noise("brown");
				noise.toDestination();
				noise.start();
			});
		});

		it("can set the type after the noise is started", () => {
			return OutputAudio(() => {
				const noise = new Noise();
				noise.toDestination();
				noise.start();
				noise.type = "brown";
			});
		});

		it("keeps the scheduled starts and stops when the type changes", async () => {
			const buffer = await Offline(({ transport }) => {
				const noise = new Noise().toDestination();
				noise.start(0.1).stop(0.3).start(0.5).stop(0.7);
				noise.type = "pink";
				transport.schedule(() => (noise.type = "brown"), 0.2);
				transport.start(0);
			}, 0.9);
			const isSilent = (from: number, to: number) =>
				buffer
					.toArray()[0]
					.slice(from * buffer.sampleRate, to * buffer.sampleRate)
					.every((value) => Math.abs(value) < 0.001);
			expect(isSilent(0, 0.09)).to.equal(true);
			expect(isSilent(0.11, 0.19)).to.equal(false);
			expect(isSilent(0.21, 0.29)).to.equal(false);
			expect(isSilent(0.32, 0.49)).to.equal(true);
			expect(isSilent(0.51, 0.69)).to.equal(false);
			expect(isSilent(0.72, 0.9)).to.equal(true);
		});

		it("can be stopped earlier than it was scheduled to", async () => {
			const buffer = await Offline(({ transport }) => {
				const noise = new Noise().toDestination();
				noise.start(0).stop(0.4);
				transport.schedule((time) => noise.stop(time), 0.1);
				transport.start(0);
			}, 0.4);
			const isSilent = (from: number, to: number) =>
				buffer
					.toArray()[0]
					.slice(from * buffer.sampleRate, to * buffer.sampleRate)
					.every((value) => Math.abs(value) < 0.001);
			expect(isSilent(0, 0.09)).to.equal(false);
			expect(isSilent(0.12, 0.4)).to.equal(true);
		});
	});
});
