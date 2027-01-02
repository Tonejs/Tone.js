import { expect } from "chai";

import { BasicTests } from "../../../test/helper/Basic.js";
import { CompareToFile } from "../../../test/helper/CompareToFile.js";
import { Offline, whenBetween } from "../../../test/helper/Offline.js";
import { SourceTests } from "../../../test/helper/SourceTests.js";
import { ToneAudioBuffer } from "../../core/context/ToneAudioBuffer.js";
import { getContext } from "../../core/Global.js";
import { GrainPlayer } from "./GrainPlayer.js";

describe("GrainPlayer", () => {
	const buffer = new ToneAudioBuffer();

	beforeEach(() => {
		return buffer.load("./test/audio/sine.wav");
	});

	// run the common tests
	BasicTests(GrainPlayer, buffer);
	SourceTests(GrainPlayer, buffer);

	it("matches a file", () => {
		return CompareToFile(
			() => {
				const player = new GrainPlayer(buffer).toDestination();
				player.start(0.1).stop(0.2);
				(player.detune = -100), (player.playbackRate = 2);
			},
			"grainPlayer.wav",
			0.16
		);
	});

	it("matches another file", () => {
		return CompareToFile(
			() => {
				const player = new GrainPlayer(buffer).toDestination();
				player.start(0.1, 0.2);
				player.loop = true;
				player.overlap = 0.005;
				player.grainSize = 0.05;
				(player.detune = 1200), (player.playbackRate = 0.5);
			},
			"grainPlayer2.wav",
			0.2
		);
	});

	context("Constructor", () => {
		it("can be constructed with a Tone.Buffer", (done) => {
			const player = new GrainPlayer(buffer);
			expect(player.buffer.get()).to.equal(buffer.get());
			player.dispose();
			done();
		});

		it("can be constructed with an AudioBuffer", (done) => {
			const player = new GrainPlayer(buffer.get());
			expect(player.buffer.get()).to.equal(buffer.get());
			player.dispose();
			done();
		});

		it("makes a sound", async () => {
			const output = await Offline(() => {
				const player = new GrainPlayer(buffer).toDestination();
				player.start();
			});
			expect(output.isSilent()).to.be.false;
		});
	});

	context("Loading", () => {
		it("loads a url which was passed in", (done) => {
			const player = new GrainPlayer("./test/audio/sine.wav", () => {
				expect(player.loaded).to.be.true;
				player.dispose();
				done();
			});
		});

		it("can be created with an options object", (done) => {
			const player = new GrainPlayer({
				url: "./test/audio/sine.wav",
				loop: true,
				onload: function () {
					expect(player.loop).to.be.true;
					player.dispose();
					done();
				},
			});
		});

		it("invokes onerror if no url", (done) => {
			const source = new GrainPlayer({
				url: "./nosuchfile.wav",
				onerror() {
					source.dispose();
					done();
				},
			});
		});
	});

	context("Looping", () => {
		beforeEach(() => {
			buffer.load("./test/audio/short_sine.wav");
		});

		it("can be set to loop", () => {
			const player = new GrainPlayer();
			player.loop = true;
			expect(player.loop).to.be.true;
			player.dispose();
		});
	});

	context("start/stop", () => {
		beforeEach(() => {
			buffer.load("./test/audio/short_sine.wav");
		});

		it("can be play for a specific duration", async () => {
			const output = await Offline(() => {
				const player = new GrainPlayer(buffer);
				player.toDestination();
				player.start(0).stop(0.1);
				return function (time) {
					whenBetween(time, 0.1, Infinity, () => {
						expect(player.state).to.equal("stopped");
					});
					whenBetween(time, 0, 0.1, () => {
						expect(player.state).to.equal("started");
					});
				};
			}, 0.3);
			expect(output.getTimeOfLastSound()).to.be.closeTo(0.1, 0.02);
		});

		it("can be play for a specific duration passed in the 'start' method", async () => {
			const output = await Offline(() => {
				const player = new GrainPlayer(buffer);
				player.toDestination();
				player.start(0, 0, 0.1);
				return function (time) {
					whenBetween(time, 0.1, Infinity, () => {
						expect(player.state).to.equal("stopped");
					});
					whenBetween(time, 0, 0.1, () => {
						expect(player.state).to.equal("started");
					});
				};
			}, 0.3);
			expect(output.getTimeOfLastSound()).to.be.closeTo(0.1, 0.02);
		});

		it("invokes the onstop method on restart", async () => {
			let wasInvoked = 0;
			await Offline(() => {
				const player = new GrainPlayer(buffer);
				player.start(0).restart(0.1).stop(0.2);
				player.onstop = () => {
					wasInvoked++;
				};
			}, 0.3);
			expect(wasInvoked).to.equal(2);
		});

		it("can play to the end of the file", async () => {
			const bufferDuration = buffer.duration;
			const output = await Offline(() => {
				const player = new GrainPlayer(buffer).toDestination();
				player.grainSize = 0.1;
				player.start(0);
			}, bufferDuration * 1.2);
			expect(output.getTimeOfLastSound()).to.be.closeTo(
				bufferDuration,
				0.1
			);
		});

		it("plays for the right time when playbackRate = 2", async () => {
			const bufferDuration = buffer.duration;
			const output = await Offline(() => {
				const player = new GrainPlayer(buffer).toDestination();
				player.playbackRate = 2;
				player.start(0);
			}, bufferDuration);
			expect(output.getTimeOfLastSound()).to.be.closeTo(
				bufferDuration * 0.5,
				0.1
			);
		});
	});

	context("offset", () => {
		// 1 second where the value of each sample is its position in seconds
		function createRamp() {
			const ramp = new Float32Array(getContext().sampleRate);
			return ToneAudioBuffer.fromArray(
				ramp.map((_, i) => i / ramp.length)
			);
		}

		[0.5, 1, 2].forEach((playbackRate) => {
			it(`starts at the offset when playbackRate = ${playbackRate}`, async () => {
				const output = await Offline(() => {
					new GrainPlayer({
						url: createRamp(),
						overlap: 0,
						playbackRate,
					})
						.toDestination()
						.start(0, 0.3);
				}, 0.05);
				expect(output.getValueAtTime(0.01)).to.be.closeTo(0.31, 0.001);
			});

			it(`starts at the correct position when the Transport is offset and playbackRate = ${playbackRate}`, async () => {
				const output = await Offline(({ transport }) => {
					new GrainPlayer({
						url: createRamp(),
						overlap: 0,
						playbackRate,
					})
						.toDestination()
						.sync()
						.start(0, 0.3);
					// 0.2 seconds of the Transport are 0.2 * playbackRate in the buffer
					transport.start(0, 0.2);
				}, 0.05);
				expect(output.getValueAtTime(0.01)).to.be.closeTo(
					0.3 + 0.2 * playbackRate + 0.01,
					0.001
				);
			});
		});
	});

	context("Get/Set", () => {
		it("can be set with an options object", () => {
			const player = new GrainPlayer();
			expect(player.loop).to.be.false;
			player.set({
				loop: true,
				loopStart: 0.4,
			});
			expect(player.loop).to.be.true;
			expect(player.loopStart).to.equal(0.4);
			player.dispose();
		});

		it("can get an options object", () => {
			const player = new GrainPlayer({
				url: "./test/audio/sine.wav",
				loopStart: 0.2,
				loopEnd: 0.3,
				loop: true,
				reverse: true,
			});
			expect(player.get().loopStart).to.equal(0.2);
			expect(player.get().loopEnd).to.equal(0.3);
			expect(player.get().loop).to.be.true;
			expect(player.get().reverse).to.be.true;
			player.dispose();
		});

		it("can get/set the playbackRate", () => {
			const player = new GrainPlayer();
			player.playbackRate = 0.5;
			expect(player.playbackRate).to.equal(0.5);
			player.dispose();
		});
	});
});
