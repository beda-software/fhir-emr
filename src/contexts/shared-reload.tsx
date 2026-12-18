import { createContext, ReactNode, RefObject, useCallback, useContext, useEffect, useRef, useState } from 'react';

type Reload = () => void;

const SharedReloadContext = createContext<Set<RefObject<Reload>> | undefined>(undefined);

/** Everything inside that uses `useSharedReload` reloads together, so one change does not leave stale lists around */
export function SharedReloadProvider({ children }: { children: ReactNode }) {
    const [reloads] = useState(() => new Set<RefObject<Reload>>());

    return <SharedReloadContext.Provider value={reloads}>{children}</SharedReloadContext.Provider>;
}

/**
 * The returned function calls `reload` and the `backgroundReload` of everything else inside the `SharedReloadProvider`.
 * `backgroundReload` runs after a change made elsewhere, so it must not disturb what the user is doing.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useSharedReload(reload: Reload, backgroundReload: Reload = reload): Reload {
    const reloads = useContext(SharedReloadContext);
    const latestReload = useRef(reload);
    const latestBackgroundReload = useRef(backgroundReload);

    useEffect(() => {
        latestReload.current = reload;
        latestBackgroundReload.current = backgroundReload;
    });

    useEffect(() => {
        if (!reloads) {
            return;
        }

        reloads.add(latestBackgroundReload);

        return () => {
            reloads.delete(latestBackgroundReload);
        };
    }, [reloads]);

    return useCallback(() => {
        latestReload.current();

        reloads?.forEach((sharedReload) => {
            if (sharedReload !== latestBackgroundReload) {
                sharedReload.current?.();
            }
        });
    }, [reloads]);
}
