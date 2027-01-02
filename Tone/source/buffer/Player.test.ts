import { expect } from "chai";

import { BasicTests } from "../../../test/helper/Basic.js";
import { CompareToFile } from "../../../test/helper/CompareToFile.js";
import { atTime, Offline, whenBetween } from "../../../test/helper/Offline.js";
import { SourceTests } from "../../../test/helper/SourceTests.js";
import { ToneAudioBuffer } from "../../core/context/ToneAudioBuffer.js";
import { getContext } from "../../core/Global.js";
import { Player } from "./Player.js";

describe("Player", () => {
	const buffer = new ToneAudioBuffer();

	beforeEach(() => {
		return buffer.load("./test/audio/sine.wav");
	});

	// run the common tests
	BasicTests(Player, buffer);
	SourceTests(Player, buffer);

	it("matches a file", () => {
		return CompareToFile(
			() => {
				const player = new Player(buffer).toDestination();
				player.start(0.1).stop(0.2);
				player.playbackRate = 2;
			},
			"player.wav",
			0.005
		);
	});

	context("Constructor", () => {
		it("can be constructed with a Tone.Buffer", () => {
			const player = new Player(buffer);
			expect(player.buffer.get()).to.equal(buffer.get());
			player.dispose();
		});

		it("can be constructed with an AudioBuffer", () => {
			const player = new Player(buffer.get());
			expect(player.buffer.get()).to.equal(buffer.get());
			player.dispose();
		});

		it("can be constructed with an unloaded Tone.Buffer", (done) => {
			const playerBuffer = new ToneAudioBuffer("./test/audio/sine.wav");
			const player = new Player(playerBuffer, () => {
				expect(player.buffer.get()).to.equal(playerBuffer.get());
				player.dispose();
				done();
			});
		});

		it("can be constructed with no arguments", () => {
			const player = new Player();
			// set the buffer
			player.buffer = buffer;
			expect(player.buffer.get()).to.equal(buffer.get());
			player.dispose();
		});
	});

	context("onstop", () => {
		it("invokes the onstop method when the player is explicitly stopped", async () => {
			let wasInvoked = false;
			await Offline(() => {
				const player = new Player({
					onstop: () => {
						wasInvoked = true;
					},
					url: buffer,
				});
				player.start(0).stop(0.1);
			}, 0.2);
			expect(wasInvoked).to.equal(true);
		});

		it("invokes the onstop method when the file is naturally over", async () => {
			let wasInvoked = false;
			await Offline(() => {
				const player = new Player(buffer);
				player.start(0);
				player.onstop = () => {
					wasInvoked = true;
					expect(player.state).to.equal("stopped");
				};
			}, buffer.duration * 1.1);
			expect(wasInvoked).to.equal(true);
		});

		it("invokes the onstop method on restart", async () => {
			let wasInvoked = 0;
			await Offline(() => {
				const player = new Player(buffer);
				player.start(0).restart(0.1).stop(0.2);
				player.onstop = () => {
					wasInvoked++;
				};
			}, 0.3);
			expect(wasInvoked).to.equal(2);
		});
	});

	context("Loading", () => {
		it("loads a url which was passed in", (done) => {
			const player = new Player("./test/audio/sine.wav", () => {
				expect(player.loaded).to.be.true;
				player.dispose();
				done();
			});
		});

		it("loads a url using the load method", async () => {
			const player = new Player();
			await player.load("./test/audio/sine.wav");
			expect(player.buffer).to.be.instanceof(ToneAudioBuffer);
		});

		it("can be created with an options object", () => {
			const player = new Player({
				loop: true,
				url: "./test/audio/sine.wav",
			});
			player.dispose();
		});

		it("invokes onerror if no url", (done) => {
			const source = new Player({
				url: "./nosuchfile.wav",
				onerror(e) {
					expect(e).to.be.instanceOf(Error);
					source.dispose();
					done();
				},
			});
		});

		it("can autostart after loading", (done) => {
			const player = new Player({
				autostart: true,
				onload(): void {
					setTimeout(() => {
						expect(player.state).to.be.equal("started");
						done();
					}, 10);
				},
				url: "./test/audio/sine.wav",
			});
		});
	});

	context("Reverse", () => {
		it("can get/set reverse", () => {
			const player = new Player();
			player.reverse = true;
			expect(player.reverse).to.equal(true);
			player.dispose();
		});

		it("can be played in reverse", async () => {
			const shorterBuffer = buffer.slice(0, buffer.duration / 2);
			const audioBuffer = (
				shorterBuffer.get() as AudioBuffer
			).getChannelData(0);
			const lastSample = audioBuffer[audioBuffer.length - 1];
			expect(lastSample).to.not.equal(0);
			const buff = await Offline(() => {
				const player = new Player({
					reverse: true,
					url: shorterBuffer.get(),
				}).toDestination();
				player.start(0);
			});
			const firstSample = buff.toArray()[0][0];
			expect(firstSample).to.equal(lastSample);
		});
	});

	context("Looping", () => {
		beforeEach(() => {
			return buffer.load("./test/audio/short_sine.wav");
		});

		it("can be set to loop", () => {
			const player = new Player();
			player.loop = true;
			expect(player.loop).to.be.true;
			player.dispose();
		});

		it("can set the loop points", () => {
			const player = new Player();
			player.loopStart = 0.4;
			expect(player.loopStart).to.equal(0.4);
			player.loopEnd = 0.5;
			expect(player.loopEnd).to.equal(0.5);
			player.setLoopPoints(0, 0.2);
			expect(player.loopStart).to.equal(0);
			expect(player.loopEnd).to.equal(0.2);
			player.dispose();
		});

		it("loops the audio", async () => {
			const buff = await Offline(() => {
				const player = new Player(buffer);
				player.loop = true;
				player.toDestination();
				player.start(0);
			}, buffer.duration * 1.5);
			expect(buff.getRmsAtTime(0)).to.be.above(0);
			expect(buff.getRmsAtTime(buffer.duration * 0.5)).to.be.above(0);
			expect(buff.getRmsAtTime(buffer.duration)).to.be.above(0);
			expect(buff.getRmsAtTime(buffer.duration * 1.2)).to.be.above(0);
		});

		it("setting the loop multiple times has no affect", async () => {
			const buff = await Offline(() => {
				const player = new Player(buffer);
				player.loop = true;
				player.loop = true;
				player.toDestination();
				player.start(0);
			}, buffer.duration * 1.5);
			expect(buff.getRmsAtTime(0)).to.be.above(0);
			expect(buff.getRmsAtTime(buffer.duration * 0.5)).to.be.above(0);
			expect(buff.getRmsAtTime(buffer.duration)).to.be.above(0);
			expect(buff.getRmsAtTime(buffer.duration * 1.2)).to.be.above(0);
		});

		it("loops the audio when loop is set after start", async () => {
			const buff = await Offline(() => {
				const player = new Player(buffer);
				player.toDestination();
				player.start(0);
				player.loop = true;
			}, buffer.duration * 1.5);
			expect(buff.getRmsAtTime(0)).to.be.above(0);
			expect(buff.getRmsAtTime(buffer.duration * 0.5)).to.be.above(0);
			expect(buff.getRmsAtTime(buffer.duration)).to.be.above(0);
			expect(buff.getRmsAtTime(buffer.duration * 1.2)).to.be.above(0);
		});

		it("offset is the loopStart when set to loop", async () => {
			const testSample =
				buffer.toArray(0)[Math.floor(0.1 * getContext().sampleRate)];
			const buff = await Offline(() => {
				const player = new Player(buffer);
				player.loopStart = 0.1;
				player.loop = true;
				player.toDestination();
				player.start(0);
			}, 0.05);
			expect(buff.toArray()[0][0]).to.equal(testSample);
		});

		it("loops the audio for the specific duration", async () => {
			const playDur = buffer.duration * 1.5;
			const buff = await Offline(() => {
				const player = new Player(buffer);
				player.loop = true;
				player.toDestination();
				player.start(0, 0, playDur);
			}, buffer.duration * 2);
			for (let time = 0; time < buffer.duration * 2; time += 0.1) {
				const val = buff.getRmsAtTime(time);
				if (time < playDur - 0.01) {
					expect(val).to.be.greaterThan(0);
				} else if (time > playDur) {
					expect(val).to.equal(0);
				}
			}
		});

		it("correctly compensates if the offset is greater than the loopEnd", async () => {
			const buff = await Offline(() => {
				// make a ramp between 0-1
				const ramp = new Float32Array(
					Math.floor(getContext().sampleRate * 0.3)
				);
				for (let i = 0; i < ramp.length; i++) {
					ramp[i] = (i / ramp.length) * 0.3;
				}
				const playerBuff = ToneAudioBuffer.fromArray(ramp);
				const player = new Player(playerBuff).toDestination();
				player.loopStart = 0.1;
				player.loopEnd = 0.2;
				player.loop = true;
				player.start(0, 0.35);
			}, 0.05);
			buff.forEach((sample, time) => {
				if (time < 0.04) {
					expect(sample).to.be.within(0.15, 0.2);
				} else if (time > 0.05 && time < 0.09) {
					expect(sample).to.be.within(0.1, 0.15);
				}
			});
		});
	});

	context("PlaybackRate", () => {
		it("reports itself as completed after the stop time when playbackRate = 1", () => {
			return Offline(() => {
				const player = new Player(buffer);
				player.start(0);
				return atTime(buffer.duration + 0.1, () => {
					expect(player.state).to.equal("stopped");
				});
			}, buffer.duration * 1.1);
		});

		it("no longer reports itself as stopped when playback rate is changed to < 1", () => {
			return Offline(() => {
				const player = new Player(buffer);
				player.start(0);
				player.playbackRate = 0.5;
				return atTime(buffer.duration + 0.1, () => {
					expect(player.state).to.equal("started");
				});
			}, buffer.duration * 1.1);
		});

		it("when end is explicitly scheduled, it does not matter if playbackRate is changed", () => {
			return Offline(() => {
				const player = new Player(buffer);
				player.start(0).stop(0.1);
				player.playbackRate = 0.5;
				return atTime(0.11, () => {
					expect(player.state).to.equal("stopped");
				});
			}, buffer.duration);
		});
	});

	context("Changing the playbackRate while playing", () => {
		/**
		 * A buffer whose value is the position in seconds divided by 10
		 */
		function positionBuffer(duration: number): ToneAudioBuffer {
			const { sampleRate } = getContext();
			return ToneAudioBuffer.fromArray(
				Float32Array.from(
					{ length: duration * sampleRate },
					(_, i) => i / sampleRate / 10
				)
			);
		}

		it("keeps the duration passed to start", async () => {
			const output = await Offline(() => {
				const player = new Player(positionBuffer(2)).toDestination();
				player.start(0, 0, 1);
				return [
					atTime(0.5, () => {
						player.playbackRate = 2;
					}),
					atTime(0.7, () => {
						expect(player.state).to.equal("started");
					}),
					atTime(0.8, () => {
						expect(player.state).to.equal("stopped");
					}),
				];
			}, 1.5);
			expect(output.getValueAtTime(0.4)).to.be.closeTo(0.04, 0.002);
			expect(output.getValueAtTime(0.7)).to.be.closeTo(0.09, 0.002);
			expect(output.getValueAtTime(0.8)).to.equal(0);
			expect(output.getValueAtTime(1.2)).to.equal(0);
		});

		it("keeps the fadeOut", async () => {
			const output = await Offline(() => {
				const player = new Player({
					url: ToneAudioBuffer.fromArray(
						new Float32Array(2 * getContext().sampleRate).fill(1)
					),
					fadeOut: 0.4,
				}).toDestination();
				player.start(0);
				return atTime(1, () => {
					player.playbackRate = 2;
				});
			}, 2);
			// ends at 1.5, so the fade starts at 1.1
			expect(output.getValueAtTime(1.05)).to.be.closeTo(1, 0.02);
			expect(output.getValueAtTime(1.3)).to.be.closeTo(0.5, 0.03);
			expect(output.getValueAtTime(1.4)).to.be.closeTo(0.25, 0.03);
			expect(output.getValueAtTime(1.6)).to.equal(0);
		});

		it("plays to the end of the buffer when synced and slowed down", async () => {
			const output = await Offline(({ transport }) => {
				const player = new Player(positionBuffer(1)).toDestination();
				player.sync().start(0);
				transport.start(0);
				return atTime(0.5, () => {
					player.playbackRate = 0.5;
				});
			}, 2);
			expect(output.getValueAtTime(0.9)).to.be.closeTo(0.07, 0.002);
			expect(output.getValueAtTime(1.4)).to.be.closeTo(0.095, 0.002);
			expect(output.getValueAtTime(1.6)).to.equal(0);
		});

		it("does not bring back the audio from before a seek", async () => {
			const output = await Offline(() => {
				const player = new Player(positionBuffer(4)).toDestination();
				player.start(0);
				return atTime(0.5, () => {
					player.seek(2);
					player.playbackRate = 1.5;
				});
			}, 1);
			expect(output.getValueAtTime(0.4)).to.be.closeTo(0.04, 0.002);
			expect(output.getValueAtTime(0.7)).to.be.closeTo(0.23, 0.002);
		});

		it("can be paused with a rate of 0", async () => {
			const output = await Offline(() => {
				const player = new Player(positionBuffer(1)).toDestination();
				player.start(0);
				return [
					atTime(0.5, () => {
						player.playbackRate = 0;
					}),
					atTime(1, () => {
						player.playbackRate = 1;
					}),
					atTime(1.4, () => {
						expect(player.state).to.equal("started");
					}),
					atTime(1.6, () => {
						expect(player.state).to.equal("stopped");
					}),
				];
			}, 2);
			expect(output.getValueAtTime(0.8)).to.be.closeTo(0.05, 0.002);
			expect(output.getValueAtTime(1.3)).to.be.closeTo(0.08, 0.002);
			expect(output.getValueAtTime(1.6)).to.equal(0);
		});

		it("ends at the right time when the rate is changed before the start", async () => {
			const output = await Offline(() => {
				const player = new Player(positionBuffer(1)).toDestination();
				player.start(0.5);
				player.playbackRate = 2;
				return [
					atTime(0.8, () => {
						expect(player.state).to.equal("started");
					}),
					atTime(1.1, () => {
						expect(player.state).to.equal("stopped");
					}),
				];
			}, 1.5);
			expect(output.getValueAtTime(0.4)).to.equal(0);
			expect(output.getValueAtTime(0.8)).to.be.closeTo(0.06, 0.002);
			expect(output.getValueAtTime(1.1)).to.equal(0);
		});
	});

	context("Get/Set", () => {
		it("can be set with an options object", () => {
			const player = new Player();
			expect(player.loop).to.be.false;
			player.set({
				fadeIn: 0.1,
				fadeOut: 0.2,
				loop: true,
				loopStart: 0.4,
			});
			expect(player.loop).to.be.true;
			expect(player.loopStart).to.equal(0.4);
			expect(player.fadeIn).to.equal(0.1);
			expect(player.fadeOut).to.equal(0.2);
			player.dispose();
		});

		it("can set attributes after player is started", () => {
			const player = new Player(buffer);
			expect(player.loop).to.be.false;
			player.start();
			player.set({
				loop: true,
				loopEnd: 0.3,
				loopStart: 0.2,
				playbackRate: 0.9,
			});
			expect(player.loop).to.be.true;
			expect(player.loopStart).to.equal(0.2);
			expect(player.loopEnd).to.equal(0.3);
			expect(player.playbackRate).to.equal(0.9);
			player.dispose();
		});

		it("can get an options object", () => {
			const player = new Player({
				loop: true,
				loopEnd: 0.3,
				loopStart: 0.2,
				reverse: true,
				url: "./test/audio/sine.wav",
			});
			expect(player.get().loopStart).to.equal(0.2);
			expect(player.get().loopEnd).to.equal(0.3);
			expect(player.get().loop).to.be.true;
			expect(player.get().reverse).to.be.true;
			player.dispose();
		});

		it("can get/set the playbackRate", () => {
			const player = new Player();
			player.playbackRate = 0.5;
			expect(player.playbackRate).to.equal(0.5);
			player.dispose();
		});
	});

	context("Start Scheduling", () => {
		it("can be start with an offset", async () => {
			const testSample =
				buffer.toArray(0)[Math.floor(0.1 * getContext().sampleRate)];
			const buff = await Offline(() => {
				const player = new Player(buffer.get());
				player.toDestination();
				player.start(0, 0.1);
			});
			expect(buff.toArray()[0][0]).to.equal(testSample);
		});

		it("is stopped and restarted when start is called twice", async () => {
			const buff = await Offline(() => {
				// make a ramp between 0-1
				const ramp = new Float32Array(
					Math.floor(getContext().sampleRate * 0.3)
				);
				for (let i = 0; i < ramp.length; i++) {
					ramp[i] = i / (ramp.length - 1);
				}
				const playerBuff = new ToneAudioBuffer().fromArray(ramp);
				const player = new Player(playerBuff).toDestination();
				player.start(0);
				player.start(0.1);
			}, 0.31);
			expect(buff.max()).to.be.lessThan(1);
		});

		it("only seeks if player is started", async () => {
			const buff = await Offline(() => {
				const player = new Player(buffer).toDestination();
				player.seek(0.2, 0.01);
			}, 0.05);
			expect(buff.isSilent()).to.be.true;
		});

		it("seeking updates stopped state", async () => {
			await Offline(() => {
				const player = new Player(buffer).toDestination();
				player.start(0);
				player.seek(buffer.duration * 0.75, 0.5);

				return (time) => {
					whenBetween(time, 0, 0.5, () => {
						expect(player.state).to.equal("started");
					});
					whenBetween(time, 0.5, 0.5 + buffer.duration * 0.25, () => {
						expect(player.state).to.equal("started");
					});
					whenBetween(
						time,
						0.5 + buffer.duration * 0.25,
						Infinity,
						() => {
							expect(player.state).to.equal("stopped");
						}
					);
				};
			}, buffer.duration);
		});

		it("can seek repeatedly past the original buffer duration (#1158)", async () => {
			// A 0.3s ramp sought back to 0 every 0.1s five times (up to 0.5s)
			// should stay started and continue playing past the original 0.3s end.
			const buff = await Offline(() => {
				const duration = 0.3;
				const ramp = new Float32Array(
					Math.floor(getContext().sampleRate * duration)
				);
				for (let i = 0; i < ramp.length; i++) {
					ramp[i] = 0.2 + (i / ramp.length) * 0.6;
				}
				const playerBuff = new ToneAudioBuffer().fromArray(ramp);
				const player = new Player(playerBuff).toDestination();
				player.start(0);
				for (let n = 1; n <= 5; n++) {
					player.seek(0, n * 0.1);
				}
				return (time) => {
					whenBetween(time, 0, 0.78, () => {
						expect(player.state).to.equal("started");
					});
					whenBetween(time, 0.82, Infinity, () => {
						expect(player.state).to.equal("stopped");
					});
				};
			}, 0.9);
			// After the 5th seek at 0.5s, samples around 0.55s (well past the
			// original 0.3s buffer end) should reflect the restarted ramp.
			buff.forEachBetween(
				(sample) => {
					expect(sample).to.be.greaterThan(0.2);
				},
				0.51,
				0.75
			);
		});

		it("can seek to a position at the given time", async () => {
			const buff = await Offline(() => {
				const ramp = new Float32Array(
					Math.floor(getContext().sampleRate * 0.3)
				);
				for (let i = 0; i < ramp.length; i++) {
					ramp[i] = (i / ramp.length) * 0.3;
				}
				const playerBuff = new ToneAudioBuffer().fromArray(ramp);
				const player = new Player(playerBuff).toDestination();
				player.start(0);
				player.seek(0.2, 0.1);
			}, 0.3);
			buff.forEach((sample, time) => {
				if (time < 0.09) {
					expect(sample).to.be.within(0, 0.1);
				} else if (time > 0.1 && time < 0.19) {
					expect(sample).to.be.within(0.2, 0.3);
				}
			});
		});

		it("can be play for a specific duration", async () => {
			const buff = await Offline(() => {
				const player = new Player(buffer);
				player.toDestination();
				player.start(0).stop(0.1);
				return (time_2) => {
					whenBetween(time_2, 0.1, Infinity, () => {
						expect(player.state).to.equal("stopped");
					});
					whenBetween(time_2, 0, 0.1, () => {
						expect(player.state).to.equal("started");
					});
				};
			}, 0.3);
			buff.forEachBetween(
				(sample) => {
					expect(sample).to.equal(0);
				},
				0.11,
				0.15
			);
		});

		it("stops playing if invoked with 'stop' at a sooner time", async () => {
			const buff = await Offline(() => {
				const player = new Player(buffer);
				player.toDestination();
				player.start(0).stop(0.1).stop(0.05);
			}, 0.3);
			expect(buff.getTimeOfLastSound()).to.be.closeTo(0.05, 0.02);
		});

		it("stops playing if at the last scheduled 'stop' time", async () => {
			const buff = await Offline(() => {
				const player = new Player(buffer);
				player.toDestination();
				player
					.start(0, 0, 0.05)
					.start(0.1, 0, 0.05)
					.start(0.2, 0, 0.05);
				player.stop(0.1);
			}, 0.3);
			expect(buff.getTimeOfLastSound()).to.be.closeTo(0.1, 0.02);
		});

		it("can retrigger multiple sources which all stop at the stop time", async () => {
			const buff = await Offline(() => {
				const player = new Player(buffer);
				player.toDestination();
				player.loop = true;
				player.start(0).start(0.1).start(0.2).stop(0.25);
			}, 0.4);
			expect(buff.getTimeOfLastSound()).to.be.closeTo(0.25, 0.02);
		});

		it("can be play for a specific duration passed in the 'start' method", async () => {
			const buff = await Offline(() => {
				const player = new Player(buffer);
				player.toDestination();
				player.start(0, 0, 0.1);
				return (time) => {
					whenBetween(time, 0.1, Infinity, () => {
						expect(player.state).to.equal("stopped");
					});
					whenBetween(time, 0, 0.1, () => {
						expect(player.state).to.equal("started");
					});
				};
			}, 0.3);
			expect(buff.getTimeOfLastSound()).to.be.closeTo(0.1, 0.02);
		});

		it("reports itself as stopped after a single iterations of the buffer", () => {
			return Offline(() => {
				const player = new Player(buffer).toDestination();
				player.start();

				return (time) => {
					whenBetween(time, buffer.duration, Infinity, () => {
						expect(player.state).to.equal("stopped");
					});
					whenBetween(time, 0, buffer.duration, () => {
						expect(player.state).to.equal("started");
					});
				};
			}, buffer.duration * 1.1);
		});

		it("plays synced to the Transport", async () => {
			const buff = await Offline(({ transport }) => {
				const player = new Player(buffer)
					.sync()
					.start(0)
					.toDestination();
				transport.start(0);
			}, 0.05);
			expect(buff.isSilent()).to.be.false;
		});

		it("does not play twice when the offset is very small", () => {
			// addresses #999 and #944
			return CompareToFile(
				() => {
					const player = new Player(buffer).toDestination();
					player.sync().start(0);
					getContext().transport.bpm.value = 125;
					getContext().transport.setLoopPoints(0, "1:0:0");
					getContext().transport.loop = true;
					getContext().transport.start(0);
				},
				"playerSyncLoop.wav",
				0.01
			);
		});

		it("offsets correctly when started by the Transport", async () => {
			const testSample =
				buffer.toArray(0)[
					Math.floor(0.13125 * getContext().sampleRate)
				];
			const buff = await Offline(({ transport }) => {
				const player = new Player(buffer)
					.sync()
					.start(0, 0.1)
					.toDestination();
				transport.start(0, 0.03125);
			}, 0.05);
			expect(buff.toArray()[0][0]).to.equal(testSample);
		});

		it("starts at the correct position when Transport is offset and playbackRate is not 1", async () => {
			const buff = await Offline(({ transport }) => {
				// make a ramp between 0-1
				const ramp = new Float32Array(
					Math.floor(getContext().sampleRate * 0.3)
				);
				for (let i = 0; i < ramp.length; i++) {
					ramp[i] = i / ramp.length;
				}
				const playerBuff = ToneAudioBuffer.fromArray(ramp);
				const player = new Player(playerBuff).toDestination();
				player.playbackRate = 0.5;
				player.sync().start(0);
				// start halfway through
				transport.start(0, 0.15);
			}, 0.05);
			// With playbackRate=0.5, transport position 0.15 maps to buffer position
			// 0.15 * 0.5 = 0.075. The ramp value there is 0.075 / 0.3 = 0.25.
			expect(buff.getValueAtTime(0)).to.be.closeTo(0.25, 0.03);
		});

		it("seeks to the correct buffer position when Transport starts at a non-zero offset with playbackRate != 1", async () => {
			const buff = await Offline(({ transport }) => {
				// Ramp 0 -> 1 over 0.4 s
				const ramp = new Float32Array(
					Math.floor(getContext().sampleRate * 0.4)
				);
				for (let i = 0; i < ramp.length; i++) {
					ramp[i] = i / ramp.length;
				}
				const playerBuff = ToneAudioBuffer.fromArray(ramp);
				const player = new Player(playerBuff).toDestination();
				// Buffer plays at 2x speed: 1 transport-second advances 2 buffer-seconds
				player.playbackRate = 2;
				player.sync().start(0);
				// Seek transport to 0.1 s. The player should start at buffer position
				// 0.1 * 2 = 0.2, giving a ramp value of 0.2 / 0.4 = 0.5.
				transport.start(0, 0.1);
			}, 0.05);
			expect(buff.getValueAtTime(0)).to.be.closeTo(0.5, 0.03);
		});

		it("explicit buffer-time offset is not scaled by playbackRate when synced", async () => {
			const buff = await Offline(({ transport }) => {
				const ramp = new Float32Array(
					Math.floor(getContext().sampleRate * 0.3)
				);
				for (let i = 0; i < ramp.length; i++) {
					ramp[i] = i / ramp.length;
				}
				const playerBuff = ToneAudioBuffer.fromArray(ramp);
				const player = new Player(playerBuff).toDestination();
				player.loop = true;
				player.playbackRate = 2;
				player.sync().start(0, 0.1);
				transport.start(0);
			}, 0.05);
			expect(buff.getValueAtTime(0)).to.be.closeTo(1 / 3, 0.03);
		});

		it("combines explicit buffer-time offset with transport-elapsed time scaled by playbackRate", async () => {
			const buff = await Offline(({ transport }) => {
				const ramp = new Float32Array(
					Math.floor(getContext().sampleRate * 0.3)
				);
				for (let i = 0; i < ramp.length; i++) {
					ramp[i] = i / ramp.length;
				}
				const playerBuff = ToneAudioBuffer.fromArray(ramp);
				const player = new Player(playerBuff).toDestination();
				player.loop = true;
				player.playbackRate = 2;
				player.sync().start(0, 0.1);
				transport.start(0, 0.05);
			}, 0.05);
			expect(buff.getValueAtTime(0)).to.be.closeTo(2 / 3, 0.03);
		});

		it("looping player wraps correctly when transport offset exceeds buffer duration (playbackRate=1)", async () => {
			// buffer duration = 1s, transport seeks to 2.5s
			// buffer offset = 2.5 * 1 = 2.5 → wrapped = 2.5 % 1 = 0.5
			const buff = await Offline(({ transport }) => {
				const ramp = new Float32Array(getContext().sampleRate); // 1 s
				for (let i = 0; i < ramp.length; i++) {
					ramp[i] = i / ramp.length;
				}
				const playerBuff = ToneAudioBuffer.fromArray(ramp);
				const player = new Player(playerBuff).toDestination();
				player.loop = true;
				player.sync().start(0);
				transport.start(0, 2.5);
			}, 0.05);
			expect(buff.getValueAtTime(0)).to.be.closeTo(0.5, 0.03);
		});

		it("looping player wraps correctly when transport offset exceeds buffer duration (playbackRate=2)", async () => {
			// buffer duration = 1s, transport seeks to 1.25s, playbackRate=2
			// buffer offset = 1.25 * 2 = 2.5 → wrapped = 2.5 % 1 = 0.5
			const buff = await Offline(({ transport }) => {
				const ramp = new Float32Array(getContext().sampleRate); // 1 s
				for (let i = 0; i < ramp.length; i++) {
					ramp[i] = i / ramp.length;
				}
				const playerBuff = ToneAudioBuffer.fromArray(ramp);
				const player = new Player(playerBuff).toDestination();
				player.loop = true;
				player.playbackRate = 2;
				player.sync().start(0);
				transport.start(0, 1.25);
			}, 0.05);
			expect(buff.getValueAtTime(0)).to.be.closeTo(0.5, 0.03);
		});

		it("looping player with loopStart/loopEnd wraps correctly when transport offset exceeds loop duration (playbackRate=2)", async () => {
			// buffer duration = 1s, loopStart=0.2, loopEnd=1.0, loopDuration=0.8
			// transport seeks to 1.15s, playbackRate=2
			// buffer offset = 1.15 * 2 = 2.3
			// wrapped = ((2.3 - 0.2) % 0.8) + 0.2 = (2.1 % 0.8) + 0.2 = 0.5 + 0.2 = 0.7
			// ramp value at 0.7 in a 1s ramp = 0.7
			const buff = await Offline(({ transport }) => {
				const ramp = new Float32Array(getContext().sampleRate); // 1 s
				for (let i = 0; i < ramp.length; i++) {
					ramp[i] = i / ramp.length;
				}
				const playerBuff = ToneAudioBuffer.fromArray(ramp);
				const player = new Player(playerBuff).toDestination();
				player.loop = true;
				player.loopStart = 0.2;
				player.loopEnd = 1.0;
				player.playbackRate = 2;
				player.sync().start(0);
				transport.start(0, 1.15);
			}, 0.05);
			expect(buff.getValueAtTime(0)).to.be.closeTo(0.7, 0.03);
		});

		it("starts with an offset when synced and started after Transport is running", async () => {
			const buff = await Offline(({ transport }) => {
				const ramp = new Float32Array(
					Math.floor(getContext().sampleRate * 0.3)
				);
				for (let i = 0; i < ramp.length; i++) {
					ramp[i] = (i / ramp.length) * 0.3;
				}
				const playerBuff = new ToneAudioBuffer().fromArray(ramp);
				const player = new Player(playerBuff).toDestination();
				transport.start(0);
				return atTime(0.1, () => {
					player.sync().start(0);
				});
			}, 0.3);
			expect(buff.getValueAtTime(0)).to.equal(0);
			expect(buff.getValueAtTime(0.05)).to.equal(0);
			expect(buff.getValueAtTime(0.11)).to.be.closeTo(0.11, 0.01);
			expect(buff.getValueAtTime(0.2)).to.be.closeTo(0.2, 0.01);
		});

		it("can pass in an offset when synced and started after Transport is running", async () => {
			const buff = await Offline(({ transport }) => {
				const ramp = new Float32Array(
					Math.floor(getContext().sampleRate * 0.3)
				);
				for (let i = 0; i < ramp.length; i++) {
					ramp[i] = (i / ramp.length) * 0.3;
				}
				const playerBuff = new ToneAudioBuffer().fromArray(ramp);
				const player = new Player(playerBuff).toDestination();
				player.loop = true;
				transport.start(0);
				return atTime(0.1, () => {
					player.sync().start(0, 0.1);
				});
			}, 0.3);
			expect(buff.getValueAtTime(0)).to.equal(0);
			expect(buff.getValueAtTime(0.05)).to.equal(0);
			expect(buff.getValueAtTime(0.11)).to.be.closeTo(0.21, 0.01);
			expect(buff.getValueAtTime(0.15)).to.be.closeTo(0.25, 0.01);
			expect(buff.getValueAtTime(0.2)).to.be.closeTo(0.0, 0.01);
			expect(buff.getValueAtTime(0.25)).to.be.closeTo(0.05, 0.01);
		});

		it("fades in and out correctly", async () => {
			let duration = 0.5;
			const buff = await Offline(() => {
				const onesArray = new Float32Array(
					getContext().sampleRate * duration
				);
				onesArray.forEach((sample, index) => {
					onesArray[index] = 1;
				});
				const onesBuffer = ToneAudioBuffer.fromArray(onesArray);
				const player = new Player({
					url: onesBuffer,
					fadeOut: 0.1,
					fadeIn: 0.1,
				}).toDestination();
				player.start(0);
			}, 0.6);
			expect(buff.getRmsAtTime(0)).to.be.closeTo(0, 0.1);
			expect(buff.getRmsAtTime(0.05)).to.be.closeTo(0.5, 0.1);
			expect(buff.getRmsAtTime(0.1)).to.be.closeTo(1, 0.1);
			duration -= 0.1;
			expect(buff.getRmsAtTime(duration)).to.be.closeTo(1, 0.1);
			expect(buff.getRmsAtTime(duration + 0.05)).to.be.closeTo(0.5, 0.1);
			expect(buff.getRmsAtTime(duration + 0.1)).to.be.closeTo(0, 0.1);
		});

		it("stops only last activeSource when restarting at intervals < latencyHint", (done) => {
			const originalLookAhead = getContext().lookAhead;
			getContext().lookAhead = 0.3;
			const player = new Player({
				onload(): void {
					player.start(undefined, undefined, 1);
					setTimeout(
						() => player.restart(undefined, undefined, 1),
						50
					);
					setTimeout(
						() => player.restart(undefined, undefined, 1),
						100
					);
					setTimeout(
						() => player.restart(undefined, undefined, 1),
						150
					);
					setTimeout(() => {
						player.restart(undefined, undefined, 1);
						const checkStopTimes = new Set();
						// @ts-ignore
						player._activeSources.forEach((source) => {
							// @ts-ignore
							checkStopTimes.add(source._stopTime);
						});
						getContext().lookAhead = originalLookAhead;
						// ensure each source has a different stopTime
						expect(checkStopTimes.size).to.equal(
							// @ts-ignore
							player._activeSources.size
						);
						done();
					}, 250);
				},
				url: "./test/audio/sine.wav",
			});
		});
	});

	context("progress", () => {
		it("can get the progress of the player", async () => {
			await Offline(() => {
				const player = new Player(buffer);
				player.start(0);
				return (time) => {
					whenBetween(time, 0, buffer.duration, () => {
						expect(player.progress).to.be.closeTo(time, 0.01);
					});
					whenBetween(time, buffer.duration, Infinity, () => {
						expect(player.progress).to.equal(0);
					});
				};
			}, buffer.duration * 1.1);
		});

		it("progress goes back to 0 when the player loops", async () => {
			await Offline(() => {
				const player = new Player(buffer);
				player.loop = true;
				player.start(0);
				return (time) => {
					whenBetween(time, 0, buffer.duration, () => {
						expect(player.progress).to.be.closeTo(time, 0.01);
					});
					whenBetween(
						time,
						buffer.duration,
						buffer.duration * 2,
						() => {
							expect(player.progress).to.be.closeTo(
								time - buffer.duration,
								0.01
							);
						}
					);
				};
			}, buffer.duration * 2);
		});

		it("loops between loopStart and loopEnd", async () => {
			await Offline(() => {
				const player = new Player(buffer);
				player.loop = true;
				player.loopStart = 0.1;
				player.loopEnd = 0.9;
				player.start(0);
				return (time) => {
					whenBetween(time, 0, 0.8, () => {
						expect(player.progress).to.be.closeTo(time + 0.1, 0.01);
					});
					whenBetween(time, 0.8, 1.6, () => {
						expect(player.progress).to.be.closeTo(time - 0.7, 0.01);
					});
					whenBetween(time, 1.6, 2.4, () => {
						expect(player.progress).to.be.closeTo(time - 1.5, 0.01);
					});
				};
			}, 2.4);
		});

		it("progress updates at the rate of the playbackRate", async () => {
			await Offline(() => {
				const player = new Player(buffer);
				player.playbackRate = 2;
				player.start(0);
				return (time) => {
					whenBetween(time, 0, buffer.duration / 2, () => {
						expect(player.progress).to.be.closeTo(time * 2, 0.01);
					});
					whenBetween(time, buffer.duration / 2, Infinity, () => {
						expect(player.progress).to.be.equal(0);
					});
				};
			}, buffer.duration);
		});

		it("playbackRate can be changed after start", async () => {
			let playbackRateChanged = false;
			await Offline(() => {
				const player = new Player(buffer);
				player.start(0);
				return (time) => {
					whenBetween(time, 0, buffer.duration * 0.5, () => {
						expect(player.progress).to.be.closeTo(time, 0.01);
					});
					if (!playbackRateChanged && time > buffer.duration * 0.5) {
						playbackRateChanged = true;
						player.playbackRate = 2;
					}
					// after the playbackRate is changed, the progress should move half as fast
					whenBetween(
						time,
						buffer.duration * 0.5,
						buffer.duration * 0.75,
						() => {
							const timeAfterHalf = time - buffer.duration * 0.5;
							expect(player.progress).to.be.closeTo(
								buffer.duration * 0.5 + timeAfterHalf * 2,
								0.01
							);
						}
					);

					whenBetween(time, buffer.duration * 0.75, Infinity, () => {
						expect(player.progress).to.be.equal(0);
					});
				};
			}, buffer.duration);
		});

		it("can start at an offset", async () => {
			await Offline(() => {
				const player = new Player(buffer);
				player.start(0, buffer.duration / 2);
				return (time) => {
					whenBetween(time, 0.01, buffer.duration / 2, () => {
						expect(player.progress).to.be.closeTo(
							time + buffer.duration / 2,
							0.01
						);
					});
					whenBetween(time, buffer.duration / 2, Infinity, () => {
						expect(player.progress).to.be.equal(0);
					});
				};
			}, buffer.duration);
		});

		it("can seek to a new position", async () => {
			await Offline(() => {
				const player = new Player(buffer);
				player.start(0);
				player.seek(0, buffer.duration / 2);
				return (time) => {
					whenBetween(time, 0, buffer.duration * 0.5, () => {
						expect(player.progress).to.be.closeTo(time, 0.01);
					});
					whenBetween(
						time,
						buffer.duration * 0.5,
						buffer.duration * 1.5,
						() => {
							expect(player.progress).to.be.closeTo(
								time - buffer.duration * 0.5,
								0.01
							);
						}
					);
					whenBetween(time, buffer.duration * 1.5, Infinity, () => {
						expect(player.progress).to.be.equal(0);
					});
				};
			}, buffer.duration * 2);
		});

		it("can start and stop multiple times", async () => {
			await Offline(() => {
				const player = new Player(buffer);
				player.start(0);
				player.stop(0.1);
				player.start(0.2, buffer.duration / 2);
				player.stop(0.3);
				return (time) => {
					whenBetween(time, 0, 0.1, () => {
						expect(player.progress).to.be.closeTo(time, 0.01);
					});
					whenBetween(time, 0.1, 0.2, () => {
						expect(player.progress).to.equal(0);
					});
					whenBetween(time, 0.2, 0.3, () => {
						expect(player.progress).to.be.closeTo(
							time - 0.2 + buffer.duration / 2,
							0.01
						);
					});
					whenBetween(time, 0.3, 0.4, () => {
						expect(player.progress).to.equal(0);
					});
				};
			}, 0.4);
		});

		it("can seek multiple times", async () => {
			await Offline(() => {
				const player = new Player(buffer);
				player.start(0);
				player.seek(1, 0.5);
				player.seek(0, 1);
				player.seek(1.5, 1.5);
				return (time) => {
					whenBetween(time, 0, 0.5, () => {
						expect(player.progress).to.be.closeTo(time, 0.01);
					});
					whenBetween(time, 0.5, 1, () => {
						expect(player.progress).to.be.closeTo(time + 0.5, 0.01);
					});
					whenBetween(time, 1, 1.5, () => {
						expect(player.progress).to.be.closeTo(time - 1, 0.01);
					});
					whenBetween(time, 1.5, buffer.duration, () => {
						expect(player.progress).to.be.closeTo(time, 0.01);
					});
					whenBetween(time, buffer.duration, Infinity, () => {
						expect(player.progress).to.equal(0);
					});
				};
			}, 3);
		});
	});
});
