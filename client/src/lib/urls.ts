export const joinUrlPaths = (...urlPaths: string[]): string => {
    // Just return a blank string if there's no paths passed in
    if (!urlPaths.length) {
        return '';
    }

    // Combine paths with a single '/' between them.
    let result = urlPaths[0];
    for (const path of urlPaths.slice(1)) {
        result = `${result.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
    }
    return result;
};
