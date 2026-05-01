type ChatMessageInput = {
	role: "user" | "assistant";
	content: string;
};

function splitIntoChunks(text: string, size: number): string[] {
	const chunks: string[] = [];
	let i = 0;
	while (i < text.length) {
		chunks.push(text.slice(i, i + size));
		i += size;
	}
	return chunks;
}

export async function createMockChatResponse(params: {
	systemPrompt: string;
	history: ChatMessageInput[];
	message: string;
}) {
	const { systemPrompt, history, message } = params;
	void systemPrompt;
	void history;

	const finalText = `Talkora (debug): Recebi sua mensagem "${message}". Esta é uma resposta simulada apenas para desenvolvimento.`;

	const encoder = new TextEncoder();
	const textChunks = splitIntoChunks(finalText, 48);

	const stream = new ReadableStream<Uint8Array>({
		async start(controller) {
			await new Promise((resolve) => setTimeout(resolve, 200));
			for (const chunk of textChunks) {
				controller.enqueue(encoder.encode(chunk));
				await new Promise((resolve) => setTimeout(resolve, 120));
			}
			controller.close();
		},
	});

	return {
		stream,
		fullText: finalText,
	};
}
