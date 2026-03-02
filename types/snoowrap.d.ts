declare module 'snoowrap' {
    class Snoowrap {
        constructor(options: {
            userAgent: string;
            clientId?: string;
            clientSecret?: string;
            refreshToken?: string;
        });
        getSubreddit(name: string): {
            search(options: {
                query: string;
                sort?: string;
                time?: string;
                limit?: number;
            }): Promise<any[]>;
        };
    }
    export = Snoowrap;
}
