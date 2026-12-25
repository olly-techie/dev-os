# Agent panes

## Model
Agent: id, name, role, state (working|blocked|idle|done), task, workspace, pane window id, log lines, permissions {files: read|write|none, network: bool, spendLimit: number}.
States mirror Herdr: working, blocked (waiting on human), idle, done.

## UX
- Sidebar lists agents with state dots; blocked agents pulse and appear in status bar.
- Pane shows task, streaming log, input box; blocked state shows the question with quick-reply buttons.
- Escalation toast when an agent blocks while its workspace is inactive.

## Mock engine (v3)
Scripted tasks with timed state transitions and log lines; one task always blocks mid-way asking a question. No model calls.

## Agent OS lessons to capture
Window model for agents, permission surfaces, spend limits UI, memory panel, identity card per agent. Document findings in docs/agent-os-lessons.md during v5.
