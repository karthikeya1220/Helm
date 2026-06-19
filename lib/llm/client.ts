export function getModel() {
  const modelName = process.env.OLLAMA_MODEL || 'llama3';
  const baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';

  return {
    generateContent: async (prompt: string) => {
      const response = await fetch(`${baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: modelName,
          prompt,
          stream: false,
          options: {
            temperature: 0.3,
            top_p: 0.8,
            num_predict: 4096,
          }
        }),
      });
      
      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Ollama call failed: ${response.status} - ${errText}`);
      }
      
      const data = await response.json();
      
      return {
        response: {
          text: () => data.response
        }
      };
    },
    
    chat: async (messages: { role: string; content: string }[]) => {
      const response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: modelName,
          messages,
          stream: false,
          options: {
            temperature: 0.4,
          }
        }),
      });
      
      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Ollama chat failed: ${response.status} - ${errText}`);
      }
      
      const data = await response.json();
      
      return {
        message: data.message
      };
    }
  };
}
