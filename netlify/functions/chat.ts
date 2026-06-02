import type { Handler } from '@netlify/functions'

const handler: Handler = async (event) => {
  console.log('Function called, method:', event.httpMethod)

  // Handle CORS preflight
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      },
      body: '',
    }
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' }
  }

  const apiKey = process.env.ANTHROPIC_API_KEY
  console.log('API Key exists:', !!apiKey)
  console.log('API Key prefix:', apiKey ? apiKey.substring(0, 8) + '...' : 'MISSING')

  if (!apiKey) {
    console.error('ANTHROPIC_API_KEY not found in environment variables')
    return {
      statusCode: 503,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'API key not configured on server' }),
    }
  }

  let messages: unknown[], systemPrompt: string
  try {
    const parsed = JSON.parse(event.body || '{}')
    messages = parsed.messages
    systemPrompt = parsed.systemPrompt
  } catch (e) {
    console.error('JSON parse error:', e)
    return { statusCode: 400, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ error: 'Invalid JSON body' }) }
  }

  if (!Array.isArray(messages) || !systemPrompt) {
    return { statusCode: 400, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ error: 'Missing messages or systemPrompt' }) }
  }

  console.log('Sending request to Anthropic, messages:', messages.length)

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 1024,
        system: systemPrompt,
        messages,
      }),
    })

    const responseText = await response.text()
    console.log('Anthropic status:', response.status)

    if (!response.ok) {
      console.error('Anthropic API error:', response.status, responseText)
      return {
        statusCode: response.status,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: responseText }),
      }
    }

    const data = JSON.parse(responseText)
    console.log('Anthropic response OK, content blocks:', data.content?.length)

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify(data),
    }
  } catch (error) {
    console.error('Fetch/parse error:', error)
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: String(error) }),
    }
  }
}

export { handler }
