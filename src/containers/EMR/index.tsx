import { Encounter, Patient, ParametersParameter } from 'fhir/r4b';
import queryString from 'query-string';
import { ReactElement, useEffect } from 'react';
import { BrowserRouter, Routes, Navigate, Route, useLocation } from 'react-router-dom';

import { RenderRemoteData } from 'aidbox-react/lib/components/RenderRemoteData';
import { useService } from 'aidbox-react/lib/hooks/service';

import { User } from '@beda.software/aidbox-types';
import config from '@beda.software/emr-config';
import { ClinicalContext } from '@beda.software/fhir-questionnaire';
import { RemoteDataResult, success } from '@beda.software/remote-data';

import { BaseLayout } from 'src/components/BaseLayout';
import { FooterLayout, defaultFooterLayout } from 'src/components/BaseLayout/Footer/context';
import { MenuLayout, MenuLayoutValue } from 'src/components/BaseLayout/Sidebar/SidebarTop/context';
import { RenderBundleResourceContext } from 'src/components/RenderBundleResourceContext';
import { Spinner } from 'src/components/Spinner';
import { CodeGrantAuth } from 'src/containers/App/auth';
import { DefaultUserWithNoRoles } from 'src/containers/App/DefaultUserWithNoRoles';
import { restoreUserSession } from 'src/containers/App/utils';
import { PublicAppointment } from 'src/containers/Appointment/PublicAppointment';
import { DocumentPrint } from 'src/containers/PatientDetails/DocumentPrint';
import { getToken, parseOAuthState, setToken } from 'src/services/auth';

import { getAuthenticatedClinicalContextDefault } from './defaultAuthenticatedClinicalContext';
import { useCodeGrantFailureSignInState, useRedirectToSignInState, useSessionRejectionInterceptor } from './hooks';

// FHIRPath mappings fail on undefined variables, so forms need empty defaults for what might be missing
const defaultClinicalContext: ParametersParameter[] = [
    { name: 'ProvenanceBundle', resource: { resourceType: 'Bundle', type: 'collection' } },
    { name: 'Encounter', resource: { resourceType: 'Encounter' } as Encounter },
];

interface EMRProps {
    authenticatedRoutes?: ReactElement;
    anonymousRoutes?: ReactElement;
    populateUserInfoSharedState?: () => Promise<RemoteDataResult<User>>;
    UserWithNoRolesComponent?: () => ReactElement;
    menuLayout: MenuLayoutValue;
    footer?: ReactElement;
    getAuthenticatedClinicalContext?: () => ParametersParameter[];
}

export function EMR(props: EMRProps) {
    const {
        authenticatedRoutes,
        anonymousRoutes,
        populateUserInfoSharedState,
        UserWithNoRolesComponent,
        menuLayout,
        footer,
        getAuthenticatedClinicalContext,
    } = props;

    // Must stay above the restore hook: effects run in declaration order, and a 401 on the
    // user-info request has to meet the interceptor.
    useSessionRejectionInterceptor();

    const [userResponse] = useService(async () => {
        const appToken = getToken();
        return appToken ? restoreUserSession(appToken, populateUserInfoSharedState) : success(null);
    });

    const renderRoutes = (user: User | null) => {
        if (user) {
            if ((user.role?.length ?? 0) === 0) {
                const UserWithNoRoles = UserWithNoRolesComponent ?? DefaultUserWithNoRoles;

                return <UserWithNoRoles />;
            }

            const layout = menuLayout();
            const defaultRoute = layout[0]?.path ?? '/encounters';
            return (
                <AuthenticatedUserEMR
                    defaultRoute={defaultRoute}
                    extra={authenticatedRoutes}
                    getAuthenticatedClinicalContext={getAuthenticatedClinicalContext}
                />
            );
        }

        return <AnonymousUserEMR extra={anonymousRoutes} />;
    };

    return (
        <div data-testid="emr-container">
            <MenuLayout.Provider value={menuLayout}>
                <FooterLayout.Provider value={footer ? footer : defaultFooterLayout}>
                    <RenderRemoteData remoteData={userResponse} renderLoading={Spinner}>
                        {(user) => (
                            <ClinicalContext context={defaultClinicalContext}>
                                <BrowserRouter>{renderRoutes(user)}</BrowserRouter>
                            </ClinicalContext>
                        )}
                    </RenderRemoteData>
                </FooterLayout.Provider>
            </MenuLayout.Provider>
        </div>
    );
}

function RedirectToSignIn() {
    const state = useRedirectToSignInState();

    return <Navigate to="/signin" replace={true} state={state} />;
}

function AnonymousUserEMR({ extra }: { extra?: ReactElement }) {
    return (
        <Routes>
            {extra}
            <Route path="/auth" element={<AuthCallback />} />
            <Route path="*" element={<RedirectToSignIn />} />
        </Routes>
    );
}

interface RouteProps {
    defaultRoute: string;
    extra?: ReactElement;
    getAuthenticatedClinicalContext?: () => ParametersParameter[];
}

function AuthenticatedUserEMR({ defaultRoute, extra, getAuthenticatedClinicalContext }: RouteProps) {
    return (
        <AuthenticatedClinicalContext getAuthenticatedClinicalContext={getAuthenticatedClinicalContext}>
            <Routes>
                <Route
                    path={`/print-patient-document/:id/:qrId`}
                    element={
                        <RenderBundleResourceContext<Patient>
                            resourceType="Patient"
                            getSearchParams={({ id }) => ({ _id: id as string })}
                        >
                            {() => <DocumentPrint />}
                        </RenderBundleResourceContext>
                    }
                />
                <Route path="/appointment/book" element={<PublicAppointment />} />
                <Route
                    path="*"
                    element={
                        <BaseLayout>
                            <Routes>
                                {extra}
                                <Route path="*" element={<Navigate to={defaultRoute} />} />
                            </Routes>
                        </BaseLayout>
                    }
                />
            </Routes>
        </AuthenticatedClinicalContext>
    );
}

function AuthenticatedClinicalContext({
    children,
    getAuthenticatedClinicalContext,
}: {
    children: ReactElement;
    getAuthenticatedClinicalContext?: () => ParametersParameter[];
}) {
    const context = getAuthenticatedClinicalContext
        ? getAuthenticatedClinicalContext()
        : getAuthenticatedClinicalContextDefault();

    return <ClinicalContext context={context}>{children}</ClinicalContext>;
}

function AuthCallback() {
    return config.authFlow === 'code' ? <CodeGrantAuth renderFailure={() => <CodeGrantFailure />} /> : <Auth />;
}

function CodeGrantFailure() {
    const signInState = useCodeGrantFailureSignInState();

    return <Navigate to="/signin" replace={true} state={signInState} />;
}

export function Auth() {
    const location = useLocation();

    useEffect(() => {
        const queryParams = queryString.parse(location.hash);

        if (queryParams.access_token) {
            setToken(queryParams.access_token as string);
            const state = parseOAuthState(queryParams.state as string | undefined);

            window.location.href = state.nextUrl ?? '/';
        }
    }, [location.hash]);

    return null;
}
