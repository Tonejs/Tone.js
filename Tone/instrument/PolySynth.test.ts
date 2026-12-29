import { expect } from "chai";

import { BasicTests, warns } from "../../test/helper/Basic.js";
import { CompareToFile } from "../../test/helper/CompareToFile.js";
import { atTime, Offline } from "../../test/helper/Offline.js";
import { OutputAudio } from "../../test/helper/OutputAudio.js";
import { FMSynth } from "./FMSynth.js";
import { MembraneSynth } from "./MembraneSynth.js";
import { MetalSynth } from "./MetalSynth.js";
import { PluckSynth } from "./PluckSynth.js";
import { PolySynth } from "./PolySynth.js";
import { Synth } from "./Synth.js";

describe("PolySynth", () => {
	BasicTests(PolySynth);

	it("matches a file", () => {
		return CompareToFile(
			() => {
				const synth = new PolySynth().toDestination();
				synth.triggerAttackRelease("C4", 0.2, 0);
				synth.triggerAttackRelease("C4", 0.1, 0.1);
				synth.triggerAttackRelease("E4", 0.1, 0.2);
				synth.triggerAttackRelease("E4", 0.1, 0.3);
				synth.triggerAttackRelease("G4", 0.1, 0.4);
				synth.triggerAttackRelease("B4", 0.1, 0.4);
				synth.triggerAttackRelease("C4", 0.2, 0.5);
			},
			"polySynth.wav",
			0.6
		);
	});

	it("matches another file", () => {
		return CompareToFile(
			() => {
				const synth = new PolySynth().toDestination();
				synth.triggerAttackRelease(["C4", "E4", "G4", "B4"], 0.2, 0);
				synth.triggerAttackRelease(["C4", "E4", "G4", "B4"], 0.2, 0.3);
			},
			"polySynth2.wav",
			0.6
		);
	});

	it("matches a file and chooses the right voice", () => {
		return CompareToFile(
			() => {
				const synth = new PolySynth().toDestination();
				synth.triggerAttackRelease(["C4", "E4"], 1, 0);
				synth.triggerAttackRelease("G4", 0.1, 0.2);
				synth.triggerAttackRelease("B4", 0.1, 0.4);
				synth.triggerAttackRelease("G4", 0.1, 0.6);
			},
			"polySynth3.wav",
			0.5
		);
	});

	it("can be constructed with monophonic synths", () => {
		expect(() => {
			const polySynth = new PolySynth(Synth);
			polySynth.dispose();
		}).to.not.throw(Error);
		expect(() => {
			const polySynth = new PolySynth(FMSynth);
			polySynth.dispose();
		}).to.not.throw(Error);
		expect(() => {
			const polySynth = new PolySynth(MetalSynth);
			polySynth.dispose();
		}).to.not.throw(Error);
		expect(() => {
			const polySynth = new PolySynth(MembraneSynth);
			polySynth.dispose();
		}).to.not.throw(Error);
	});

	context("Playing Notes", () => {
		it("triggerAttackRelease can take an array of durations", async () => {
			await OutputAudio(() => {
				const polySynth = new PolySynth();
				polySynth.toDestination();
				polySynth.triggerAttackRelease(["C4", "D4"], [0.1, 0.2]);
			});
		});

		it("triggerAttack and triggerRelease can be invoked without arrays", async () => {
			const buffer = await Offline(() => {
				const polySynth = new PolySynth();
				polySynth.set({ envelope: { release: 0.1 } });
				polySynth.toDestination();
				polySynth.triggerAttack("C4", 0);
				polySynth.triggerRelease("C4", 0.1);
			}, 0.3);
			expect(buffer.getTimeOfFirstSound()).to.be.closeTo(0, 0.01);
			expect(buffer.getValueAtTime(0.2)).to.be.closeTo(0, 0.01);
		});

		it("can stop all of the currently playing sounds", async () => {
			const buffer = await Offline(() => {
				const polySynth = new PolySynth();
				polySynth.set({ envelope: { release: 0.1 } });
				polySynth.toDestination();
				polySynth.triggerAttack(["C4", "E4", "G4", "B4"], 0);
				return atTime(0.1, () => {
					polySynth.releaseAll();
				});
			}, 0.3);
			expect(buffer.getTimeOfFirstSound()).to.be.closeTo(0, 0.01);
			expect(buffer.getTimeOfLastSound()).to.be.closeTo(0.2, 0.01);
		});

		it("is silent before being triggered", async () => {
			const buffer = await Offline(() => {
				const polySynth = new PolySynth();
				polySynth.toDestination();
			});
			expect(buffer.isSilent()).to.be.true;
		});

		it("can be scheduled to start in the future", async () => {
			const buffer = await Offline(() => {
				const polySynth = new PolySynth();
				polySynth.toDestination();
				polySynth.triggerAttack("C4", 0.1);
			}, 0.3);
			expect(buffer.getTimeOfFirstSound()).to.be.closeTo(0.1, 0.01);
		});

		it("can stop all sounds scheduled to start in the future when disposed", async () => {
			const buffer = await Offline(() => {
				const polySynth = new PolySynth();
				polySynth.set({ envelope: { release: 0.1 } });
				polySynth.toDestination();
				polySynth.triggerAttackRelease(["C4", "E4", "G4", "B4"], 0.2);
				return atTime(0.1, () => {
					polySynth.dispose();
				});
			}, 0.3);
			expect(buffer.isSilent()).to.be.true;
		});

		it("disposes voices when they are no longer used", async () => {
			await Offline(() => {
				const polySynth = new PolySynth(Synth, {
					envelope: {
						release: 0.1,
					},
				});
				polySynth.toDestination();
				polySynth.triggerAttackRelease(
					["C4", "E4", "G4", "B4", "D5"],
					0.1,
					0
				);
				return [
					atTime(0, () => {
						expect(polySynth.activeVoices).to.equal(5);
					}),
					atTime(0.3, () => {
						expect(polySynth.activeVoices).to.equal(0);
					}),
				];
			}, 10);
		});

		it("warns when too much polyphony is attempted and notes are dropped", () => {
			warns(() => {
				return Offline(() => {
					const polySynth = new PolySynth({
						maxPolyphony: 2,
					});
					polySynth.toDestination();
					polySynth.triggerAttack(["C4", "D4", "G4"], 0.1);
				}, 0.3);
			});
		});

		it("reports the active notes", async () => {
			await Offline(() => {
				const polySynth = new PolySynth();
				polySynth.set({ envelope: { release: 0.1 } });
				polySynth.toDestination();
				polySynth.triggerAttackRelease("C4", 0.1, 0.1);
				polySynth.triggerAttackRelease("D4", 0.1, 0.2);
				polySynth.triggerAttackRelease("C4", 0.1, 0.5);
				polySynth.triggerAttackRelease("C4", 0.1, 0.6);
				return [
					atTime(0, () => {
						expect(polySynth.activeVoices).to.equal(0);
					}),
					atTime(0.1, () => {
						expect(polySynth.activeVoices).to.equal(1);
					}),
					atTime(0.2, () => {
						expect(polySynth.activeVoices).to.equal(2);
					}),
					atTime(0.3, () => {
						expect(polySynth.activeVoices).to.equal(1);
					}),
					atTime(0.4, () => {
						expect(polySynth.activeVoices).to.equal(0);
					}),
					atTime(0.5, () => {
						expect(polySynth.activeVoices).to.equal(1);
					}),
					atTime(0.6, () => {
						expect(polySynth.activeVoices).to.equal(2);
					}),
					atTime(0.7, () => {
						expect(polySynth.activeVoices).to.equal(1);
					}),
					atTime(0.8, () => {
						expect(polySynth.activeVoices).to.equal(0);
					}),
				];
			}, 1);
		});

		it("can trigger another attack before the release has ended", async () => {
			// compute the end time
			const buffer = await Offline(() => {
				const synth = new PolySynth(Synth, {
					envelope: {
						release: 0.1,
					},
				});
				synth.toDestination();
				synth.triggerAttack("C4", 0.05);
				synth.triggerRelease("C4", 0.1);
				synth.triggerAttack("C4", 0.15);
				synth.triggerRelease("C4", 0.2);
			}, 1);
			expect(buffer.getTimeOfLastSound()).to.be.closeTo(0.3, 0.01);
		});

		it("can trigger another attack right after the release has ended", async () => {
			// compute the end time
			const buffer = await Offline(() => {
				const synth = new PolySynth(Synth, {
					envelope: {
						release: 0.1,
					},
				});
				synth.toDestination();
				synth.triggerAttack("C4", 0.05);
				synth.triggerRelease("C4", 0.1);
				synth.triggerAttack("C4", 0.2);
				synth.triggerRelease("C4", 0.3);
				return atTime(0.41, () => {
					expect(synth.activeVoices).to.equal(0);
				});
			}, 1);
			expect(buffer.getTimeOfLastSound()).to.be.closeTo(0.4, 0.01);
		});

		it("releases the new note when it is played again during the release of releaseAll", async () => {
			let activeVoices = -1;
			const buffer = await Offline(() => {
				const synth = new PolySynth(Synth, {
					envelope: {
						release: 0.5,
					},
				}).toDestination();
				return [
					atTime(0, () => synth.triggerAttack("C4")),
					atTime(0.1, () => synth.releaseAll()),
					atTime(0.2, () => synth.triggerAttack("C4")),
					atTime(0.3, () => synth.triggerRelease("C4")),
					atTime(1, () => (activeVoices = synth.activeVoices)),
				];
			}, 1.2);
			expect(activeVoices).to.equal(0);
			expect(buffer.getTimeOfLastSound()).to.be.closeTo(0.8, 0.02);
		});

		it("releases the new note when it is played again after a releaseAll in the future", async () => {
			const buffer = await Offline(() => {
				const synth = new PolySynth(Synth, {
					envelope: {
						release: 0.5,
					},
				}).toDestination();
				synth.triggerAttack("C4", 0);
				synth.releaseAll(0.2);
				synth.triggerAttack("C4", 0.3);
				synth.triggerRelease("C4", 0.4);
			}, 1.2);
			expect(buffer.getTimeOfLastSound()).to.be.closeTo(0.9, 0.02);
		});

		it("does not cancel an earlier release when releaseAll is scheduled in the future", async () => {
			const buffer = await Offline(() => {
				const synth = new PolySynth(Synth, {
					envelope: {
						release: 0.1,
					},
				}).toDestination();
				synth.triggerAttackRelease("C4", 0.2, 0);
				return atTime(0.1, () => synth.releaseAll("+0.5"));
			}, 1);
			expect(buffer.getTimeOfLastSound()).to.be.closeTo(0.3, 0.02);
		});

		it("releases a future scheduled note with a future releaseAll", async () => {
			const buffer = await Offline(() => {
				const synth = new PolySynth(Synth, {
					envelope: {
						release: 0.1,
					},
				}).toDestination();
				synth.triggerAttack("C4", 0.2);
				synth.releaseAll(0.5);
			}, 1);
			expect(buffer.getTimeOfFirstSound()).to.be.closeTo(0.2, 0.02);
			expect(buffer.getTimeOfLastSound()).to.be.closeTo(0.6, 0.02);
		});

		it("does not extend an already-releasing voice when releaseAll is called", async () => {
			const buffer = await Offline(() => {
				const synth = new PolySynth(Synth, {
					envelope: {
						release: 0.5,
					},
				}).toDestination();
				synth.triggerAttack("C4", 0);
				synth.triggerRelease("C4", 0.1);
				synth.releaseAll(0.2);
			}, 1);
			expect(buffer.getTimeOfLastSound()).to.be.closeTo(0.6, 0.02);
		});
	});

	context("Transport sync", () => {
		it("can be synced to the transport", async () => {
			const buffer = await Offline(({ transport }) => {
				const polySynth = new PolySynth(Synth, {
					envelope: {
						release: 0.1,
					},
				}).sync();
				polySynth.toDestination();
				polySynth.triggerAttackRelease("C4", 0.1, 0.1);
				polySynth.triggerAttackRelease("E4", 0.1, 0.3);
				transport.start(0.1);
			}, 0.8);
			expect(buffer.getTimeOfFirstSound()).to.be.closeTo(0.2, 0.01);
			expect(buffer.getTimeOfLastSound()).to.be.closeTo(0.6, 0.01);
		});

		it("is silent until the transport is started", async () => {
			const buffer = await Offline(({ transport }) => {
				const synth = new PolySynth(Synth).sync().toDestination();
				synth.triggerAttackRelease("C4", 0.5);
				transport.start(0.5);
			}, 1);
			expect(buffer.getTimeOfFirstSound()).is.closeTo(0.5, 0.1);
		});

		it("stops when the transport is stopped", async () => {
			const buffer = await Offline(({ transport }) => {
				const synth = new PolySynth(Synth, {
					envelope: {
						release: 0,
					},
				})
					.sync()
					.toDestination();
				synth.triggerAttackRelease("C4", 0.5);
				transport.start(0.5).stop(1);
			}, 1.5);
			expect(buffer.getTimeOfLastSound()).is.closeTo(1, 0.1);
		});

		it("goes silent at the loop boundary", async () => {
			const buffer = await Offline(({ transport }) => {
				const synth = new PolySynth(Synth, {
					envelope: {
						release: 0,
					},
				})
					.sync()
					.toDestination();
				synth.triggerAttackRelease("C4", 0.8, 0.5);
				transport.loopEnd = 1;
				transport.loop = true;
				transport.start();
			}, 2);
			expect(buffer.getRmsAtTime(0)).to.be.closeTo(0, 0.05);
			expect(buffer.getRmsAtTime(0.6)).to.be.closeTo(0.2, 0.05);
			expect(buffer.getRmsAtTime(1.1)).to.be.closeTo(0, 0.05);
			expect(buffer.getRmsAtTime(1.6)).to.be.closeTo(0.2, 0.05);
		});

		it("releases a note which is restarted while the stopped note is still releasing", async () => {
			const buffer = await Offline(({ transport }) => {
				const synth = new PolySynth(Synth, {
					envelope: {
						release: 0.5,
					},
				})
					.sync()
					.toDestination();
				synth.triggerAttackRelease("C4", 0.3, 0);
				transport.start(0).stop(0.2).start(0.3);
			}, 1.5);
			expect(buffer.getTimeOfLastSound()).to.be.closeTo(1.1, 0.02);
		});

		it("releases the first note of the loop when it is held over the loop boundary", async () => {
			const buffer = await Offline(({ transport }) => {
				const synth = new PolySynth(Synth, {
					envelope: {
						release: 0.5,
					},
				})
					.sync()
					.toDestination();
				synth.triggerAttackRelease("C4", 0.1, 0);
				synth.triggerAttackRelease("C4", 0.5, 0.8);
				transport.loopEnd = 1;
				transport.loop = true;
				transport.start(0);
			}, 1.75);
			expect(buffer.getTimeOfLastSound()).to.be.closeTo(1.6, 0.02);
		});

		it("releases a note which is played again after the transport position changes", async () => {
			let activeVoices = -1;
			const buffer = await Offline(({ transport }) => {
				const synth = new PolySynth(Synth, {
					envelope: {
						release: 0.5,
					},
				})
					.sync()
					.toDestination();
				synth.triggerAttackRelease("C4", 0.3, 0);
				transport.start(0);
				return [
					atTime(0.2, () => {
						transport.seconds = 0;
					}),
					atTime(1.2, () => (activeVoices = synth.activeVoices)),
				];
			}, 1.5);
			expect(activeVoices).to.equal(0);
			expect(buffer.getTimeOfLastSound()).to.be.closeTo(1, 0.02);
		});

		it("can unsync", async () => {
			const buffer = await Offline(({ transport }) => {
				const synth = new PolySynth(Synth, {
					envelope: {
						sustain: 1,
						release: 0,
					},
				})
					.sync()
					.toDestination()
					.unsync();
				synth.triggerAttackRelease("C4", 1, 0.5);
				transport.start().stop(1);
			}, 2);
			expect(buffer.getRmsAtTime(0)).to.be.closeTo(0, 0.05);
			expect(buffer.getRmsAtTime(0.6)).to.be.closeTo(0.6, 0.05);
			expect(buffer.getRmsAtTime(1.4)).to.be.closeTo(0.6, 0.05);
			expect(buffer.getRmsAtTime(1.6)).to.be.closeTo(0, 0.05);
		});
	});

	context("API", () => {
		it("can be constructed with an options object", () => {
			const polySynth = new PolySynth(Synth, {
				envelope: {
					sustain: 0.3,
				},
			});
			expect(polySynth.get().envelope.sustain).to.equal(0.3);
			polySynth.dispose();
		});

		it("throws an error when used without a monophonic synth", () => {
			expect(() => {
				// @ts-ignore
				new PolySynth(PluckSynth);
			}).throws(Error);
		});

		it("can pass in the volume", () => {
			const polySynth = new PolySynth({
				volume: -12,
			});
			expect(polySynth.volume.value).to.be.closeTo(-12, 0.1);
			polySynth.dispose();
		});

		it("can get/set attributes", () => {
			const polySynth = new PolySynth();
			polySynth.set({
				envelope: { decay: 3 },
			});
			expect(polySynth.get().envelope.decay).to.equal(3);
			polySynth.dispose();
		});
	});
});
