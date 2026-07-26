export const handler = async function (event) {
  console.log('Function invoked');
  console.log('Method:', event.httpMethod);
  console.log('API Key exists:', !!process.env.ANTHROPIC_API_KEY);
  console.log('Request body:', event.body ? event.body.substring(0, 200) : 'EMPTY');

  // CORS preflight
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      },
      body: '',
    };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error('ANTHROPIC_API_KEY is not set');
    return {
      statusCode: 503,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'API key not configured on server' }),
    };
  }

  let messages, systemPrompt;
  try {
    const parsed = JSON.parse(event.body || '{}');
    messages = parsed.messages;
    systemPrompt = parsed.systemPrompt;
    console.log('Parsed OK — messages:', Array.isArray(messages) ? messages.length : 'NOT_ARRAY',
      'systemPrompt length:', systemPrompt ? systemPrompt.length : 0);
  } catch (parseError) {
    console.error('Parse error:', parseError.message);
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Invalid JSON: ' + parseError.message }),
    };
  }

  if (!Array.isArray(messages) || !systemPrompt) {
    console.error('Missing fields — messages:', messages, 'systemPrompt:', !!systemPrompt);
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Missing messages or systemPrompt' }),
    };
  }

  console.log('Sending request to Anthropic...');
  try {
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
        messages: messages,
      }),
    });

    const errorBody = await response.text();
    console.log('Anthropic status:', response.status);

    if (!response.ok) {
      console.error('Anthropic error:', response.status, errorBody);
      // If model not found, retry with stable fallback
      if (response.status === 404 || (response.status === 400 && errorBody.includes('model'))) {
        console.log('Retrying with fallback model claude-3-5-sonnet-20241022...');
        const retry = await fetch('https://api.anthropic.com/v1/messages', {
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
            messages: messages,
          }),
        });
        const retryBody = await retry.text();
        console.log('Fallback model status:', retry.status);
        if (!retry.ok) {
          console.error('Fallback model also failed:', retry.status, retryBody);
          return {
            statusCode: 502,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: retryBody }),
          };
        }
        return {
          statusCode: 200,
          headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
          body: retryBody,
        };
      }
      return {
        statusCode: 502,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: errorBody }),
      };
    }

    console.log('Anthropic response OK');
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      body: errorBody,
    };
  } catch (fetchError) {
    console.error('Fetch error:', fetchError.message);
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Fetch failed: ' + fetchError.message }),
    };
  }
};
