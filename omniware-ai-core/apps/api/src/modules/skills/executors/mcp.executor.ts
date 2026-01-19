import { Injectable, Logger } from '@nestjs/common';
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { Skill } from '@prisma/client';

@Injectable()
export class McpExecutor {
    private readonly logger = new Logger(McpExecutor.name);

    async execute(skill: Skill, params: any): Promise<any> {
        const config = skill.config as any;
        const { serverCmd, serverArgs, tool } = config;

        if (!serverCmd || !tool) {
            throw new Error('MCP skill requires serverCmd and tool in config');
        }

        this.logger.debug(`Connecting to MCP server: ${serverCmd} ${serverArgs?.join(' ') || ''}`);

        const transport = new StdioClientTransport({
            command: serverCmd,
            args: serverArgs || [],
        });

        const client = new Client(
            {
                name: "omniware-ai-client",
                version: "1.0.0",
            }
        );


        try {
            await client.connect(transport);
            this.logger.debug(`Connected to MCP server. Executing tool: ${tool}`);

            const result = await client.callTool({
                name: tool,
                arguments: params,
            });

            return result;
        } catch (error: any) {
            this.logger.error(`MCP skill execution failed: ${error.message}`);
            return { error: true, message: error.message };
        } finally {
            // It's better to manage persistent connections in a registry, 
            // but for MVP we connect/disconnect per call.
            try {
                // close transport if possible
            } catch (e) { }
        }
    }
}
