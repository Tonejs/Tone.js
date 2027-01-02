import { expect } from "chai";

import { BasicTests } from "../../../test/helper/Basic.js";
import { Offline } from "../../../test/helper/Offline.js";
import { ToneAudioBuffer } from "../../core/context/ToneAudioBuffer.js";
import { Signal } from "../../signal/Signal.js";
import { Convolver } from "./Convolver.js";

describe("Convolver", () => {
	BasicTests(Convolver);

	const ir = new ToneAudioBuffer();

	const testFile = "./test/audio/sineStereo.wav";

	before(() => {
		return ir.load(testFile);
	});

	context("API", () => {
		it("can pass in options in the constructor", () => {
			const convolver = new Convolver({
				normalize: false,
				url: testFile,
			});
			expect(convolver.normalize).to.be.false;
			convolver.dispose();
		});

		it("can get set normalize", () => {
			const convolver = new Convolver();
			convolver.normalize = false;
			expect(convolver.normalize).to.be.false;
			convolver.dispose();
		});

		it("invokes the onload function when loaded", (done) => {
			const convolver = new Convolver({
				url: testFile,
				onload(): void {
					convolver.dispose();
					done();
				},
			});
		});

		it("load returns a Promise", async () => {
			const convolver = new Convolver();
			await convolver.load(testFile);
			convolver.dispose();
		});

		it("load invokes the second callback", async () => {
			const convolver = new Convolver();
			await convolver.load(testFile);
			convolver.dispose();
		});

		it("can assign the buffer twice", () => {
			const convolver = new Convolver(ir);
			convolver.buffer = ir;
			convolver.dispose();
		});

		it("can be constructed with a buffer", () => {
			const convolver = new Convolver(ir);
			expect((convolver.buffer as ToneAudioBuffer).get()).to.equal(
				ir.get()
			);
			convolver.dispose();
		});

		it("can be constructed with loaded buffer", (done) => {
			const buffer = new ToneAudioBuffer({
				url: testFile,
				onload(): void {
					const convolver = new Convolver(buffer);
					expect(convolver.buffer).is.not.null;
					buffer.dispose();
					convolver.dispose();
					done();
				},
			});
		});

		it("can be constructed with unloaded buffer", (done) => {
			const convolver = new Convolver({
				url: new ToneAudioBuffer({
					url: testFile,
				}),
				onload(): void {
					expect(convolver.buffer).is.not.null;
					convolver.dispose();
					done();
				},
			});
			// is null before then
			expect(convolver.buffer).to.be.null;
		});
	});

	context("normalize", () => {
		// without the normalization, a single impulse doesn't change the input
		function createImpulse() {
			const impulse = new Float32Array(128);
			impulse[0] = 1;
			return ToneAudioBuffer.fromArray(impulse);
		}

		it("does not normalize a buffer passed to the constructor if it is false", async () => {
			const output = await Offline(() => {
				const convolver = new Convolver({
					normalize: false,
					url: createImpulse(),
				}).toDestination();
				new Signal(1).connect(convolver);
			});
			expect(output.getValueAtTime(0.05)).to.be.closeTo(1, 0.001);
		});

		it("normalizes the buffer by default", async () => {
			const output = await Offline(() => {
				const convolver = new Convolver(
					createImpulse()
				).toDestination();
				new Signal(1).connect(convolver);
			});
			expect(output.getValueAtTime(0.05)).to.be.lessThan(0.5);
		});

		it("is kept when the buffer is replaced", async () => {
			const output = await Offline(() => {
				const convolver = new Convolver({
					normalize: false,
					url: createImpulse(),
				}).toDestination();
				convolver.buffer = createImpulse();
				expect(convolver.normalize).to.be.false;
				new Signal(1).connect(convolver);
			});
			expect(output.getValueAtTime(0.05)).to.be.closeTo(1, 0.001);
		});

		it("is kept when a url is loaded", async () => {
			const convolver = new Convolver({ normalize: false });
			await convolver.load(testFile);
			expect(convolver.normalize).to.be.false;
			convolver.dispose();
		});
	});
});
