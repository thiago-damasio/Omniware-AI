import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';

export interface FlowNode {
    id: string;
    type: 'START' | 'MESSAGE' | 'CHOICE' | 'TOOL' | 'END';
    data: any;
}

export interface FlowEdge {
    id: string;
    source: string;
    target: string;
    condition?: string;
}

@Injectable()
export class FlowEngineService {
    private readonly logger = new Logger(FlowEngineService.name);

    constructor(private prisma: PrismaService) { }

    /**
     * Execute a flow for a given starting node
     */
    async executeFlow(flowId: string, _context: any): Promise<void> {
        const flow = await this.prisma.flow.findUnique({
            where: { id: flowId },
        });

        if (!flow || !flow.isActive) {
            throw new Error(`Flow ${flowId} not found or inactive`);
        }

        const nodes = flow.nodes as unknown as FlowNode[];
        const edges = flow.edges as unknown as FlowEdge[];

        let currentNode = nodes.find((n) => n.type === 'START');

        while (currentNode && currentNode.type !== 'END') {
            this.logger.debug(`Executing node: ${currentNode.id} (${currentNode.type})`);

            // Node Processing Logic
            switch (currentNode.type) {
                case 'MESSAGE':
                    this.logger.log(`[Flow Message]: ${currentNode.data.text}`);
                    // Here we would normally send the message to the channel
                    break;
                case 'TOOL':
                    // Integration with SkillExecutor would go here
                    break;
            }

            // Find next node
            const edge = edges.find((e) => e.source === currentNode?.id);
            if (!edge) break;

            currentNode = nodes.find((n) => n.id === edge.target);
        }

        this.logger.log(`Flow ${flowId} execution finished`);
    }
}
