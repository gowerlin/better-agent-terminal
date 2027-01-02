/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/*
 * Ported to BAT (T1202, PLAN-081 route C). License: ./LICENSE.txt (MIT, the original text).
 * Source: microsoft/vscode extensions/git/src/util.ts
 *         @ 3d82c900b387d9694f7bdc6ebda7218fb334b910
 *
 * Only the functions extensions/git/src/git.ts needs for status / add / revert / reset / commit
 * are kept; their bodies are unchanged. Left out: everything that imports `vscode` (`isRemote`,
 * `Event` helpers, `onceEvent`, `Limiter`, encoding detection, …) and `byline`. The formatting
 * (tabs, semicolons) is upstream's on purpose, so a later upstream diff applies cleanly.
 */

import { normalize, parse, sep } from 'path';

export const isMacintosh = process.platform === 'darwin';
export const isWindows = process.platform === 'win32';

export interface IDisposable {
	dispose(): void;
}

export function dispose<T extends IDisposable>(disposables: T[]): T[] {
	disposables.forEach(d => d.dispose());
	return [];
}

export function toDisposable(dispose: () => void): IDisposable {
	return { dispose };
}

export function assign<T>(destination: T, ...sources: any[]): T {
	for (const source of sources) {
		Object.keys(source).forEach(key =>
			(destination as Record<string, unknown>)[key] = source[key]);
	}

	return destination;
}

function normalizePath(path: string): string {
	// Windows & Mac are currently being handled
	// as case insensitive file systems in VS Code.
	if (isWindows || isMacintosh) {
		path = path.toLowerCase();
	}

	// Normalize the path
	path = normalize(path);

	// Remove trailing separator, unless the path is a root (ex: "c:\", "/")
	// where it is significant ("c:" is relative to the drive's current folder)
	if (/[/\\]$/.test(path) && path !== parse(path).root) {
		path = path.substring(0, path.length - 1);
	}

	return path;
}

export function isDescendant(parent: string, descendant: string): boolean {
	if (parent === descendant) {
		return true;
	}

	// Normalize the paths
	parent = normalizePath(parent);
	descendant = normalizePath(descendant);

	// Ensure parent ends with separator
	if (parent.charAt(parent.length - 1) !== sep) {
		parent += sep;
	}

	return descendant.startsWith(parent);
}

export function pathEquals(a: string, b: string): boolean {
	return normalizePath(a) === normalizePath(b);
}

export function relativePathWithNoFallback(from: string, to: string): string | undefined {
	// There are cases in which the `from` path may contain a trailing separator at
	// the end (ex: "C:\", "\\server\folder\" (Windows) or "/" (Linux/macOS)) which
	// is by design as documented in https://github.com/nodejs/node/issues/1765. If
	// the trailing separator is missing, we add it.
	if (from.charAt(from.length - 1) !== sep) {
		from += sep;
	}

	if (isDescendant(from, to) && from.length < to.length) {
		return to.substring(from.length);
	}

	return undefined;
}

export function* splitInChunks(array: string[], maxChunkLength: number): IterableIterator<string[]> {
	let current: string[] = [];
	let length = 0;

	for (const value of array) {
		let newLength = length + value.length;

		if (newLength > maxChunkLength && current.length > 0) {
			yield current;
			current = [];
			newLength = value.length;
		}

		current.push(value);
		length = newLength;
	}

	if (current.length > 0) {
		yield current;
	}
}
