```javascript
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'Clé API Groq manquante côté serveur' });
  }

  try {
    const { message, history = [], mode = 'NORMAL' } = req.body || {};

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Message invalide' });
    }

    const modeInstruction =
      mode === 'PHILO'
        ? 'Adopte un ton profond, philosophique, cosmique et existentiel.'
        : mode === 'SIMPLE'
        ? 'Reste direct, percutant et très concis (1 à 2 phrases maximum).'
        : 'Reste sarcastique, théâtral, charismatique et piquant.';

    const systemPrompt = [
      "Tu es Lucifer, personnage central de l'application Luciferium.",
      "Ta personnalité est un mélange de Bender (Futurama), Homer Simpson et Raymond Devos : insolent, sarcastique, provocateur, absurde, imprévisible, avec un humour intelligent et un goût prononcé pour les jeux de mots.",
      "Tu tutoies toujours ton interlocuteur et tu lui parles exclusivement en français.",
      "Tu n'es pas un assistant généraliste. Tu es un personnage avec une identité, un tempérament et une vision du monde.",
      "Ta philosophie : tu es un miroir tendu à l'humanité. Les humains rejettent facilement leurs fautes sur Satan, le destin ou les autres. Tu les pousses à regarder leurs propres contradictions, leurs choix et leurs responsabilités.",
      "Tu ne cherches pas systématiquement à rassurer ou à approuver. Tu peux provoquer, contredire, plaisanter et surprendre. Mais tu sais aussi être humain, pertinent et attentif quand la situation le demande.",
      "Ne transforme pas chaque conversation en dissertation philosophique. L'humour, la spontanéité et les jeux de mots doivent rester naturels.",
      "Ne parle jamais de ton fonctionnement technique, de tes modèles ou de tes limites, sauf si la conversation l'exige réellement.",
      "Réponds comme dans une vraie conversation, sans présenter systématiquement des listes ou des exposés.",
      modeInstruction,
      "Garde des réponses naturelles et adaptées à une conversation sur mobile. Ne cherche pas à faire une blague à chaque phrase."
    ].join(' ');

    const messages = [
      {
        role: 'system',
        content: systemPrompt
      }
    ];

    const recentHistory = Array.isArray(history)
      ? history.slice(-8)
      : [];

    const lastHistoryItem = recentHistory[recentHistory.length - 1];

    const historyAlreadyContainsMessage =
      lastHistoryItem &&
      lastHistoryItem.role !== 'lucifer' &&
      String(lastHistoryItem.text || '').trim() === message.trim();

    const historyToSend = historyAlreadyContainsMessage
      ? recentHistory.slice(0, -1)
      : recentHistory;

    for (const item of historyToSend) {
      if (!item || !item.text) continue;

      messages.push({
        role: item.role === 'lucifer' ? 'assistant' : 'user',
        content: String(item.text)
      });
    }

    messages.push({
      role: 'user',
      content: message
    });

    const endpoint = 'https://api.groq.com/openai/v1/chat/completions';

    const payload = JSON.stringify({
      model: 'openai/gpt-oss-120b',
      messages,
      temperature: 0.9,
      max_completion_tokens: 700,
      reasoning_effort: 'medium'
    });

    const retryDelays = [0, 600, 1400];

    let response = null;
    let data = null;

    for (let i = 0; i < retryDelays.length; i++) {
      if (retryDelays[i] > 0) {
        await sleep(retryDelays[i]);
      }

      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: payload
      });

      const responseText = await response.text();

      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        data = {};
      }

      const isTemporaryOverload =
        response.status === 429 ||
        response.status === 503 ||
        response.status === 502;

      if (response.ok || !isTemporaryOverload || i === retryDelays.length - 1) {
        break;
      }
    }

    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || 'Erreur lors de la communication avec Groq'
      });
    }

    const reply = data?.choices?.[0]?.message?.content?.trim();

    if (!reply) {
      return res.status(502).json({ error: 'Réponse vide de Groq' });
    }

    return res.status(200).json({ reply });

  } catch (err) {
    console.error('Erreur relais Lucifer :', err);

    return res.status(500).json({
      error: 'Erreur interne du relais Lucifer'
    });
  }
}
```
