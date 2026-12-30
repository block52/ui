// tsup inlines *.svg imports as data-URL strings (see tsup.config.ts).
declare module "*.svg" {
    const url: string;
    export default url;
}
