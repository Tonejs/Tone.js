/**
 * The threshold for correctness for operators. Less than one sample even
 * at very high sampling rates (e.g. `1e-6 < 1 / 192000`).
 */
const EPSILON = 1e-6;

/**
 * Test if A is greater than B
 */
export function GT(a: number, b: number): boolean {
	return a > b + EPSILON;
}

/**
 * Test if A is greater than or equal to B
 */
export function GTE(a: number, b: number): boolean {
	return GT(a, b) || EQ(a, b);
}

/**
 * Test if A is less than B
 */
export function LT(a: number, b: number): boolean {
	return a + EPSILON < b;
}

/**
 * Test if A is less than or equal to B
 */
export function LTE(a: number, b: number): boolean {
	return LT(a, b) || EQ(a, b);
}

/**
 * Test if A is equal to B
 */
export function EQ(a: number, b: number): boolean {
	return Math.abs(a - b) < EPSILON;
}

/**
 * Positive modulo in [0, modulus) that snaps values within EPSILON
 * of 0 or `modulus` to 0.
 */
export function mod(value: number, modulus: number): number {
	const remainder = ((value % modulus) + modulus) % modulus;
	if (EQ(remainder, 0) || EQ(remainder, modulus)) {
		return 0;
	}
	return remainder;
}

/**
 * Clamp the value within the given range
 */
export function clamp(value: number, min: number, max: number): number {
	return Math.max(Math.min(value, max), min);
}

/**
 * Like Math.floor, but a value within EPSILON below an integer floors to
 * that integer.
 */
export function floor(value: number): number {
	return Math.floor(value + EPSILON);
}

/**
 * Like Math.ceil, but a value within EPSILON above an integer ceils to
 * that integer.
 */
export function ceil(value: number): number {
	return Math.ceil(value - EPSILON);
}
