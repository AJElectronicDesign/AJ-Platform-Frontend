import type { RouteObject } from 'react-router-dom'
import { AuthLayout } from '@/app/layouts/auth-layout'
import { PublicLayout } from '@/app/layouts/public-layout'
import {
  DeliveryCertificateRoute,
  DeliveryOrderDetailRoute,
  CertificateCreateRoute,
  CertificateEditRoute,
  CertificatePreviewRoute,
  DeliveryOrderCreateRoute,
  DeliveryOrderEditRoute,
  DeliveryOrderListRoute,
  RegisterDeliveryRoute,
} from '@/app/router/delivery-order-routes'
import { RequireAuth } from '@/features/auth/presentation/require-auth'
import { LoginPage } from '@/features/auth/presentation/pages/login-page'
import { WhoWeArePage } from '@/features/company/presentation/pages/who-we-are-page'
import { WhatWeDoPage } from '@/features/company/presentation/pages/what-we-do-page'
import { OurWorkPage } from '@/features/company/presentation/pages/our-work-page'
import { LandingPage } from '@/features/landing/presentation/pages/landing-page'
import { ClientDetailPage } from '@/features/clients/presentation/pages/client-detail-page'
import { ClientFormPage } from '@/features/clients/presentation/pages/client-form-page'
import { ClientListPage } from '@/features/clients/presentation/pages/client-list-page'
import { QuoteDetailPage } from '@/features/quotes/presentation/pages/quote-detail-page'
import { QuoteFormPage } from '@/features/quotes/presentation/pages/quote-form-page'
import { QuotePreviewPage } from '@/features/quotes/presentation/pages/quote-preview-page'
import { QuoteListPage } from '@/features/quotes/presentation/pages/quote-list-page'
import { DashboardPage } from '@/features/dashboard/presentation/pages/dashboard-page'
import { ReceivablesPage } from '@/features/receivables/presentation/pages/receivables-page'
import { InternalLayout } from '@/features/workspace/presentation/internal-layout'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <PublicLayout />,
    children: [
      {
        index: true,
        element: <LandingPage />,
      },
      {
        path: 'who-we-are',
        element: <WhoWeArePage />,
      },
      {
        path: 'what-we-do',
        element: <WhatWeDoPage />,
      },
      {
        path: 'our-work',
        element: <OurWorkPage />,
      },
    ],
  },
  {
    path: '/login',
    element: <AuthLayout />,
    children: [
      {
        index: true,
        element: <LoginPage />,
      },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        path: '/app',
        element: <InternalLayout />,
        children: [
          {
            index: true,
            element: <DashboardPage />,
          },
          {
            path: 'clientes',
            element: <ClientListPage />,
          },
          {
            path: 'clientes/nuevo',
            element: <ClientFormPage mode="create" />,
          },
          {
            path: 'clientes/:clientId',
            element: <ClientDetailPage />,
          },
          {
            path: 'clientes/:clientId/editar',
            element: <ClientFormPage mode="edit" />,
          },
          {
            path: 'cotizaciones',
            element: <QuoteListPage />,
          },
          {
            path: 'cotizaciones/nueva',
            element: <QuoteFormPage mode="create" />,
          },
          {
            path: 'cotizaciones/:quoteId/vista-previa',
            element: <QuotePreviewPage />,
          },
          {
            path: 'cotizaciones/:quoteId',
            element: <QuoteDetailPage />,
          },
          {
            path: 'cotizaciones/:quoteId/editar',
            element: <QuoteFormPage mode="edit" />,
          },
          {
            path: 'ordenes-de-entrega',
            element: <DeliveryOrderListRoute />,
          },
          {
            path: 'ordenes-de-entrega/nueva',
            element: <DeliveryOrderCreateRoute />,
          },
          {
            path: 'ordenes-de-entrega/:orderId/editar',
            element: <DeliveryOrderEditRoute />,
          },
          {
            path: 'ordenes-de-entrega/:orderId/certificados/nuevo',
            element: <CertificateCreateRoute />,
          },
          {
            path: 'ordenes-de-entrega/:orderId/certificados/:certificateId/editar',
            element: <CertificateEditRoute />,
          },
          {
            path: 'ordenes-de-entrega/:orderId/certificados/:certificateId/vista-previa',
            element: <CertificatePreviewRoute />,
          },
          {
            path: 'ordenes-de-entrega/:orderId/registrar-entrega',
            element: <RegisterDeliveryRoute />,
          },
          {
            path: 'ordenes-de-entrega/:orderId/certificados/:deliveryId',
            element: <DeliveryCertificateRoute />,
          },
          {
            path: 'ordenes-de-entrega/:orderId',
            element: <DeliveryOrderDetailRoute />,
          },
          {
            path: 'cuentas-por-cobrar',
            element: <ReceivablesPage />,
          },
        ],
      },
    ],
  },
]
