#!/bin/sh
# T1212 (PLAN-081): BAT's "refuse to answer" askpass for the git children of the Git panel
# (fetch / pull / push / commit; electron/git/vscode-git/askpass-env.ts sets GIT_ASKPASS /
# SSH_ASKPASS to this file). It never answers: stdout stays empty, one line goes to stderr and the
# exit code is not 0, so git / ssh fail at once instead of waiting for a prompt nobody can see.
# The line names what was asked, for the panel's explanation (docs/agent-guide/git-write-operations.md):
#   bat-askpass: refused <username|password|passphrase|host-key|unknown>
# 🔴 The prompt is only matched (never run, never printed, never written anywhere): it may hold a
#    host name, a user name or a key path.
case "$*" in
  *"authenticity of host"*|*"continue connecting"*|*"yes/no"*) kind=host-key ;;
  *[Pp]assphrase*|*"PIN for"*) kind=passphrase ;;
  *[Uu]sername*) kind=username ;;
  *[Pp]assword*) kind=password ;;
  *) kind=unknown ;;
esac
printf 'bat-askpass: refused %s\n' "$kind" >&2
exit 1
