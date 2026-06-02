import type { Handler } from '@netlify/functions'

const handler: Handler = async (event) => {
  console.log('Function called, method:', event.httpMethod)

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' }
  }

  const apiKey = process.env.ANTHROPIC_API_KEY
  console.log('API Key exists:', !!apiKey)

  if (!apiKey) {
    console.error('ANTHROPIC_API_KEY not found in environment variables')
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'API key not configured' }),
    }
  }

  try {
    const { messages, systemPrompt } = JSON.parse(event.body || '{}')
    console.log('Messages count:', messages?.length, 'System prompt length:', systemPrompt?.length)

    console.log('Sending request to Anthropic...')
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1024,
        system: systemPrompt,
        messages,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('Anthropic API error:', response.status, errorText)
      return {
        statusCode: response.status,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: errorText }),
      }
    }

    const data = await response.json()
    console.log('Anthropic response received, content blocks:', data.content?.length)
    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify(data),
    }
  } catch (error) {
    console.error('Function error:', error)
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Internal server error' }),
    }
  }
}

export { handler }
