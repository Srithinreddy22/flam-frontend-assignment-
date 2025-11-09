export interface Point {
    x: number;
    y: number;
    timestamp: number;
}
export interface Stroke {
    id: string;
    userId: string;
    points: Point[];
    color: string;
    strokeWidth: number;
    tool: 'brush' | 'eraser';
    startTime: number;
    endTime?: number;
}
export interface Operation {
    id: string;
    type: 'add' | 'remove';
    strokeId: string;
    userId: string;
    timestamp: number;
}
//# sourceMappingURL=types.d.ts.map