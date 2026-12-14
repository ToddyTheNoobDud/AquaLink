import type Connection from './Connection.ts'

// Discord sends the server and state updates separately, in either order.
export function voiceCredentials(connection: Connection) {
  const { endpoint, token, sessionId, channelId } = connection.getVoiceInfo()
  if (!endpoint || !token || !sessionId || !channelId) {
    return null
  }

  return { endpoint, token, sessionId, channelId }
}
