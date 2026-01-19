export interface LLMResponse {
    content: string;
    toolCalls?: ToolCall[];
    model: string;
    tokensIn: number;
    tokensOut: number;
}

export interface ToolCall {
    id: string;
    type: 'function';
    function: {
        name: string;
        arguments: string;
    };
}
