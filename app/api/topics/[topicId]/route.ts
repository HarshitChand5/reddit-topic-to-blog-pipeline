import { NextRequest, NextResponse } from 'next/server';
import { deleteTopic } from '@/lib/services/topicService';

/**
 * DELETE /api/topics/[topicId]
 * Deletes a topic and its associated questions
 */
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ topicId: string }> }
) {
    try {
        const { topicId } = await params;

        if (!topicId) {
            return NextResponse.json(
                { error: 'Topic ID is required' },
                { status: 400 }
            );
        }

        const success = await deleteTopic(topicId);

        if (!success) {
            return NextResponse.json(
                { error: 'Topic not found' },
                { status: 404 }
            );
        }

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error('Error in DELETE /api/topics/[topicId]:', error);
        return NextResponse.json(
            { error: error.message || 'Internal server error' },
            { status: 500 }
        );
    }
}
