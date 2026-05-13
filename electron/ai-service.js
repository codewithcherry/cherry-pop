const OpenAI = require('openai');

class AiService {
  constructor(store) {
    this.store = store;
    this.openai = null;
    this._initClient();
  }

  _initClient() {
    const apiKey = this.store.get('ai.apiKey');
    if (apiKey) {
      this.openai = new OpenAI({ apiKey });
    } else {
      this.openai = null;
    }
  }

  updateApiKey(apiKey) {
    this.store.set('ai.apiKey', apiKey);
    this._initClient();
  }

  hasApiKey() {
    return !!this.openai;
  }

  /**
   * Processes a message using AI.
   * Extracts a short summary, determines urgency, and extracts action items.
   * @param {string} text The raw message text
   * @param {string} sender The sender's name
   * @returns {Promise<{summary: string, priority: string, actionItems: string[]}>}
   */
  async processMessage(text, sender) {
    if (!this.openai) {
      return null;
    }

    try {
      const prompt = `
You are a desktop companion AI. Your job is to process an incoming chat message and return a JSON object.
Analyze the message and determine:
1. "summary": A concise summary of the message (max 60 characters).
2. "priority": "HIGH" if the message implies urgency, an emergency, a blocker, or requires immediate attention. Otherwise "NORMAL".
3. "actionItems": An array of actionable items explicitly asked of the user. If none, return an empty array.

Sender: ${sender}
Message: ${text}

Respond ONLY with valid JSON in this exact format:
{
  "summary": "Short summary",
  "priority": "NORMAL",
  "actionItems": []
}
`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini', // or another fast model
        messages: [{ role: 'user', content: prompt }],
        response_format: { type: 'json_object' },
        temperature: 0.2,
      });

      const result = JSON.parse(response.choices[0].message.content);
      return {
        summary: result.summary || 'New message',
        priority: result.priority === 'HIGH' ? 'HIGH' : 'NORMAL',
        actionItems: Array.isArray(result.actionItems) ? result.actionItems : [],
      };
    } catch (err) {
      console.error('[Brainy] AI processing error:', err.message);
      return null;
    }
  }
}

module.exports = { AiService };
