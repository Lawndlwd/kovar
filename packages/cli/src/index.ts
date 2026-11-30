// What kovar's own packages use of the command: the studio tools (kovar's AI serves them too, through
// the api's internal port), how a tool answers, and kovar's address from outside.
export { CLI_SETTING_NAMES } from './settings.js'
export { remote } from './remote.js'
export { remoteStudio, type StudioTransport } from './studio-client.js'
export { workspaceArg } from './tools/args.js'
export { safe } from './tools/format.js'
export { registerStudioTools } from './tools/studio.js'
