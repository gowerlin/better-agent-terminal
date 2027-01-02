/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/*
 * Ported to BAT (T1202, PLAN-081 route C). License: ./LICENSE.txt (MIT, the original text).
 * Sources: microsoft/vscode @ 3d82c900b387d9694f7bdc6ebda7218fb334b910
 *   - extensions/git/src/api/git.constants.ts: `GitErrorCodes` (unchanged; typed here as a
 *     plain object, because api/git.d.ts — the `satisfies` target — is not ported)
 *   - extensions/git/src/api/git.d.ts: `CommitOptions` (unchanged)
 */

export const GitErrorCodes = Object.freeze({
	BadConfigFile: 'BadConfigFile',
	BadRevision: 'BadRevision',
	AuthenticationFailed: 'AuthenticationFailed',
	NoUserNameConfigured: 'NoUserNameConfigured',
	NoUserEmailConfigured: 'NoUserEmailConfigured',
	NoRemoteRepositorySpecified: 'NoRemoteRepositorySpecified',
	NotAGitRepository: 'NotAGitRepository',
	NotASafeGitRepository: 'NotASafeGitRepository',
	NotAtRepositoryRoot: 'NotAtRepositoryRoot',
	Conflict: 'Conflict',
	StashConflict: 'StashConflict',
	UnmergedChanges: 'UnmergedChanges',
	PushRejected: 'PushRejected',
	ForcePushWithLeaseRejected: 'ForcePushWithLeaseRejected',
	ForcePushWithLeaseIfIncludesRejected: 'ForcePushWithLeaseIfIncludesRejected',
	RemoteConnectionError: 'RemoteConnectionError',
	DirtyWorkTree: 'DirtyWorkTree',
	CantOpenResource: 'CantOpenResource',
	GitNotFound: 'GitNotFound',
	CantCreatePipe: 'CantCreatePipe',
	PermissionDenied: 'PermissionDenied',
	CantAccessRemote: 'CantAccessRemote',
	RepositoryNotFound: 'RepositoryNotFound',
	RepositoryIsLocked: 'RepositoryIsLocked',
	BranchNotFullyMerged: 'BranchNotFullyMerged',
	NoRemoteReference: 'NoRemoteReference',
	InvalidBranchName: 'InvalidBranchName',
	BranchAlreadyExists: 'BranchAlreadyExists',
	NoLocalChanges: 'NoLocalChanges',
	NoStashFound: 'NoStashFound',
	LocalChangesOverwritten: 'LocalChangesOverwritten',
	NoUpstreamBranch: 'NoUpstreamBranch',
	IsInSubmodule: 'IsInSubmodule',
	WrongCase: 'WrongCase',
	CantLockRef: 'CantLockRef',
	CantRebaseMultipleBranches: 'CantRebaseMultipleBranches',
	PatchDoesNotApply: 'PatchDoesNotApply',
	NoPathFound: 'NoPathFound',
	UnknownPath: 'UnknownPath',
	EmptyCommitMessage: 'EmptyCommitMessage',
	BranchFastForwardRejected: 'BranchFastForwardRejected',
	BranchNotYetBorn: 'BranchNotYetBorn',
	TagConflict: 'TagConflict',
	CherryPickEmpty: 'CherryPickEmpty',
	CherryPickConflict: 'CherryPickConflict',
	WorktreeContainsChanges: 'WorktreeContainsChanges',
	WorktreeAlreadyExists: 'WorktreeAlreadyExists',
	WorktreeBranchAlreadyUsed: 'WorktreeBranchAlreadyUsed',
});

export type GitErrorCode = typeof GitErrorCodes[keyof typeof GitErrorCodes];

export interface CommitOptions {
	all?: boolean | 'tracked';
	amend?: boolean;
	signoff?: boolean;
	/**
	 * true  - sign the commit
	 * false - do not sign the commit
	 * undefined - use the repository/global git config
	 */
	signCommit?: boolean;
	empty?: boolean;
	noVerify?: boolean;
	requireUserConfig?: boolean;
	useEditor?: boolean;
	verbose?: boolean;
	/**
	 * string    - execute the specified command after the commit operation
	 * undefined - execute the command specified in git.postCommitCommand
	 *             after the commit operation
	 * null      - do not execute any command after the commit operation
	 */
	postCommitCommand?: string | null;
}
