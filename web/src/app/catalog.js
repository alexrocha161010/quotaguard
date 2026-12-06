// Catálogo de assinaturas de IA: alimenta o seletor "Plano compartilhado" e as categorias da vitrine.
// Ícone da categoria = nome em PATHS (ui.jsx). Cor da marca só para o monograma do serviço.

export const CATEGORIES = [
  { id: 'assistants', icon: 'chat' },
  { id: 'coding', icon: 'code' },
  { id: 'image', icon: 'image' },
  { id: 'video', icon: 'video' },
  { id: 'audio', icon: 'music' },
  { id: 'writing', icon: 'pen' },
  { id: 'research', icon: 'book' },
  { id: 'productivity', icon: 'briefcase' },
  { id: 'other', icon: 'sparkle' },
];

const S = (name, category, color) => ({ name, category, color });

export const SERVICES = [
  // Chat e assistentes
  S('Google AI Ultra', 'assistants', '#4285F4'), S('Google AI Pro', 'assistants', '#4285F4'),
  S('ChatGPT Pro', 'assistants', '#10A37F'), S('ChatGPT Plus', 'assistants', '#10A37F'), S('ChatGPT Business', 'assistants', '#10A37F'),
  S('Claude Max', 'assistants', '#D97757'), S('Claude Pro', 'assistants', '#D97757'), S('Claude Team', 'assistants', '#D97757'),
  S('SuperGrok', 'assistants', '#111827'), S('Microsoft Copilot Pro', 'assistants', '#0078D4'),
  S('Perplexity Pro', 'assistants', '#1F8A8A'), S('Perplexity Max', 'assistants', '#1F8A8A'),
  S('Mistral Le Chat Pro', 'assistants', '#F97316'), S('Poe', 'assistants', '#5D5CDE'), S('Meta AI', 'assistants', '#0866FF'),
  // Programação
  S('Cursor Pro', 'coding', '#111827'), S('Cursor Ultra', 'coding', '#111827'), S('Cursor Teams', 'coding', '#111827'),
  S('GitHub Copilot Pro', 'coding', '#24292F'), S('GitHub Copilot Pro+', 'coding', '#24292F'), S('GitHub Copilot Business', 'coding', '#24292F'),
  S('Windsurf Pro', 'coding', '#0B8F7A'), S('Antigravity', 'coding', '#4285F4'), S('Replit Core', 'coding', '#F26207'),
  S('Lovable Pro', 'coding', '#E5484D'), S('Bolt Pro', 'coding', '#1E40AF'), S('v0 Premium', 'coding', '#111827'),
  S('JetBrains AI Ultimate', 'coding', '#7B3FF2'), S('Tabnine Pro', 'coding', '#6D28D9'),
  // Imagem
  S('Midjourney', 'image', '#0F172A'), S('Leonardo AI', 'image', '#8B5CF6'), S('Ideogram', 'image', '#111827'),
  S('Adobe Firefly', 'image', '#FA0F00'), S('Krea', 'image', '#111827'), S('Freepik Premium+', 'image', '#1273EB'),
  S('Canva Pro', 'image', '#00C4CC'), S('Recraft', 'image', '#111827'),
  // Vídeo
  S('Runway', 'video', '#111827'), S('Kling AI', 'video', '#0EA5E9'), S('Pika', 'video', '#DB2777'),
  S('Luma Dream Machine', 'video', '#111827'), S('Hailuo AI', 'video', '#2563EB'), S('Higgsfield', 'video', '#65A30D'),
  S('HeyGen', 'video', '#6D28D9'), S('Synthesia', 'video', '#4F46E5'), S('CapCut Pro', 'video', '#111827'),
  // Voz e música
  S('ElevenLabs', 'audio', '#111827'), S('Suno', 'audio', '#111827'), S('Udio', 'audio', '#E11D48'),
  S('Descript', 'audio', '#4F46E5'), S('Murf AI', 'audio', '#7C3AED'),
  // Escrita
  S('Grammarly Pro', 'writing', '#15C39A'), S('QuillBot Premium', 'writing', '#499557'), S('Jasper', 'writing', '#E11D48'),
  S('Copy.ai', 'writing', '#2563EB'), S('Wordtune', 'writing', '#7C3AED'),
  // Pesquisa e estudo
  S('NotebookLM Plus', 'research', '#4285F4'), S('Consensus Pro', 'research', '#0F766E'), S('Elicit Plus', 'research', '#F59E0B'),
  S('SciSpace Premium', 'research', '#2563EB'), S('Scite', 'research', '#111827'),
  // Produtividade
  S('Notion AI', 'productivity', '#111827'), S('Gamma Pro', 'productivity', '#7C3AED'), S('Manus', 'productivity', '#111827'),
  S('Genspark Plus', 'productivity', '#111827'), S('Otter.ai Pro', 'productivity', '#2563EB'), S('Fireflies Pro', 'productivity', '#7C3AED'),
  S('Zapier AI', 'productivity', '#FF4F00'), S('Microsoft 365 Copilot', 'productivity', '#0078D4'),
];

const byName = new Map(SERVICES.map((s) => [s.name.toLowerCase(), s]));
export const findService = (name) => byName.get(String(name || '').trim().toLowerCase()) || null;
export const categoryIcon = (id) => (CATEGORIES.find((c) => c.id === id) || CATEGORIES[CATEGORIES.length - 1]).icon;
