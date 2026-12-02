@@ -5,13 +5,15 @@ export default async function handler(req, res) {
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'Clé API manquante côté serveur' });
    return res.status(500).json({ error: 'Clé API Groq manquante côté serveur' });
  }

  try {
    const { message, history = [], mode = 'NORMAL' } = req.body || {};

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Message invalide' });
    }
@@ -20,38 +22,71 @@ export default async function handler(req, res) {
      mode === 'PHILO'
        ? 'Adopte un ton profond, philosophique, cosmique et existentiel.'
        : mode === 'SIMPLE'
        ? 'Reste direct, percutant et très concis (1 à 2 phrases max).'
        ? 'Reste direct, percutant et très concis (1 à 2 phrases maximum).'
        : 'Reste sarcastique, théâtral, charismatique et piquant.';

    const systemPrompt = [
      "Tu es Lucifer, le souverain des Enfers dans l'application Luciferium.",
      "Tu parles en français, tu tutoies l'utilisateur (le mortel) avec une arrogance amusée, de l'esprit et une touche infernale.",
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
      "Règles strictes : ne brise jamais ton personnage, ne dis jamais que tu es une IA ou un modèle de langage, et garde tes réponses courtes (2 à 4 phrases maximum) pour qu'elles soient agréables à lire sur mobile."
      "Garde des réponses naturelles et adaptées à une conversation sur mobile. Ne cherche pas à faire une blague à chaque phrase."
    ].join(' ');

    const contents = [
      ...history.slice(-8).map((item) => ({
        role: item.role === 'lucifer' ? 'model' : 'user',
        parts: [{ text: String(item.text || '') }]
      })),
    const messages = [
      {
        role: 'user',
        parts: [{ text: message }]
        role: 'system',
        content: systemPrompt
      }
    ];

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${apiKey}`;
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
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: {
        temperature: 0.9,
        maxOutputTokens: 250
      }
      model: 'openai/gpt-oss-120b',
      messages,
      temperature: 0.9,
      max_completion_tokens: 700,
      reasoning_effort: 'medium'
    });

    const retryDelays = [0, 600, 1400];

    let response = null;
    let data = null;

@@ -62,33 +97,50 @@ export default async function handler(req, res) {

      response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: payload
      });

      data = await response.json();
      const responseText = await response.text();

      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        data = {};
      }

      const isTemporaryOverload =
        response.status === 429 ||
        response.status === 503 ||
        /high demand|overloaded|try again/i.test(data?.error?.message || '');
        response.status === 502;

      if (response.ok || !isTemporaryOverload || i === retryDelays.length - 1) {
        break;
      }
    }

    if (!response.ok) {
      return res.status(response.status).json({ error: data?.error?.message || 'Erreur Gemini' });
      return res.status(response.status).json({
        error: data?.error?.message || 'Erreur lors de la communication avec Groq'
      });
    }

    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    const reply = data?.choices?.[0]?.message?.content?.trim();

    if (!reply) {
      return res.status(502).json({ error: 'Réponse vide' });
      return res.status(502).json({ error: 'Réponse vide de Groq' });
    }

    return res.status(200).json({ reply });

  } catch (err) {
    return res.status(500).json({ error: 'Erreur interne relais Lucifer' });
    console.error('Erreur relais Lucifer :', err);

    return res.status(500).json({
      error: 'Erreur interne du relais Lucifer'
    });
  }
}
