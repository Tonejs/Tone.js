import { expect } from "chai";

import { EQ, GT, GTE, LT, LTE, mod } from "./Math.js";

describe("Math", () => {
	context("comparisons", () => {
		it("compares numbers with epsilon tolerance", () => {
			expect(EQ(1, 1 + 1e-7)).to.be.true;
			expect(EQ(1, 1 + 1e-5)).to.be.false;
			expect(GT(1 + 1e-5, 1)).to.be.true;
			expect(GT(1 + 1e-7, 1)).to.be.false;
			expect(GTE(1 - 1e-7, 1)).to.be.true;
			expect(LT(1 - 1e-5, 1)).to.be.true;
			expect(LT(1 - 1e-7, 1)).to.be.false;
			expect(LTE(1 + 1e-7, 1)).to.be.true;
			expect(LTE(1 + 1e-5, 1)).to.be.false;
		});
	});

	context("mod", () => {
		it("returns positive remainders in [0, modulus)", () => {
			expect(mod(0.2, 0.5)).to.be.closeTo(0.2, 1e-9);
			expect(mod(1.05, 0.5)).to.be.closeTo(0.05, 1e-9);
			expect(mod(-0.3, 0.5)).to.be.closeTo(0.2, 1e-9);
			expect(mod(-1.05, 0.5)).to.be.closeTo(0.45, 1e-9);
		});

		it("snaps floating-point multiples near 0 or modulus to 0", () => {
			expect(mod(0.9, 0.3)).to.equal(0);
			expect(mod(-0.9, 0.3)).to.equal(0);
			expect(mod(0.6, 0.3)).to.equal(0);
			expect(mod(345.6, 115.19999999999999)).to.equal(0);
			expect(mod(-1e-14, 0.5)).to.equal(0);
			expect(mod(1e-14, 0.5)).to.equal(0);
		});
	});
});
