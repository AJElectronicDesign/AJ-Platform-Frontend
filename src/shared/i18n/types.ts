export type Locale = 'en' | 'es'

export interface CallToActionCopy {
  label: string
  href: string
}

export interface SectionIntroCopy {
  eyebrow: string
  title: string
  description: string
}

export interface ServiceCopy {
  title: string
  description: string
  benefit: string
  details: {
    introduction: string
    capabilities: string[]
    deliverables: string[]
  }
}

export interface TechnologyCategoryCopy {
  title: string
  description: string
}

export interface ProcessStepCopy {
  label: string
  description: string
}

export interface PurposeValueCopy {
  title: string
  description: string
}

export interface IndustryCopy {
  title: string
  description: string
}

export interface CommonCatalog {
  contact: string
  email: string
  phone: string
  location: string
  navigate: string
  social: string
  copyright: string
  backToHome: string
  openMenu: string
  closeMenu: string
  language: string
  myAj: string
  learnMore: string
  requestQuotation: string
  whatWeDo: string
  typicalDeliverables: string
  relatedTechnologies: string
  loading: string
  contentUnavailable: string
  theme: {
    light: string
    dark: string
  }
  chooseFile: string
  noFile: string
}

export interface NavigationCatalog {
  whoWeAre: string
  whatWeDo: string
  ourWork: string
  contact: string
  overview: string
  purposeValues: string
  ourPeople: string
  ourLeaders: string
  contactUs: string
  services: string
  industriesMarkets: string
  alliances: string
  clients: string
  selectedWork: string
  technologies: string
}

export interface HomeCatalog {
  hero: {
    eyebrow: string
    title: string
    description: string
    primaryCta: CallToActionCopy
    secondaryCta: CallToActionCopy
  }
  clientsSection: {
    title: string
    description: string
  }
  servicesSection: SectionIntroCopy
  teamSection: {
    title: string
    description: string
    imageAlt: string
  }
  processSection: SectionIntroCopy
  process: Record<string, ProcessStepCopy>
  technologiesSection: SectionIntroCopy & {
    pipeline: string[]
  }
  technologies: Record<string, TechnologyCategoryCopy>
  technologyNames: Record<string, string>
  services: Record<string, ServiceCopy>
  clientLogoAlt: string
  video: {
    title: string
    description: string
    placeholderLabel: string
    note: string
  }
  contactSection: SectionIntroCopy
  contactForm: {
    name: string
    namePlaceholder: string
    email: string
    emailPlaceholder: string
    phone: string
    phonePlaceholder: string
    message: string
    messagePlaceholder: string
    sending: string
    sentTo: string
    validationError: string
    success: string
    sendError: string
  }
}

export interface CompanyCatalog {
  overview: {
    eyebrow: string
    title: string
    headline: string
    paragraphs: string[]
    ctaLabel: string
    imageAlt: string
  }
  purposeValues: {
    eyebrow: string
    title: string
    description: string
    items: Record<string, PurposeValueCopy>
  }
  people: {
    eyebrow: string
    title: string
    description: string
    imageAlt: string
  }
  leaders: {
    eyebrow: string
    title: string
    description: string
    people: Record<
      string,
      {
        role: string
        imageAlt: string
      }
    >
  }
  whatWeDo: {
    eyebrow: string
    title: string
    description: string
  }
  industries: {
    eyebrow: string
    title: string
    description: string
    items: Record<string, IndustryCopy>
  }
  ourWork: {
    eyebrow: string
    title: string
    description: string
  }
}

export interface AuthCatalog {
  login: {
    eyebrow: string
    title: string
    description: string
    email: string
    emailPlaceholder: string
    password: string
    passwordPlaceholder: string
    submit: string
    submitting: string
    publicSitePrompt: string
    backHome: string
    validation: string
    invalid_credentials: string
    rate_limited: string
    network: string
    unavailable: string
    unknown: string
  }
  session: {
    network: string
    unavailable: string
    retry: string
  }
}

export interface AppCatalog {
  session: {
    loading: string
  }
  shell: {
    navigation: string
    openNavigation: string
    closeNavigation: string
    logout: string
    loggingOut: string
    publicSite: string
  }
  modules: {
    dashboard: string
    clients: string
    quotations: string
    deliveryOrders: string
    receivables: string
  }
  placeholder: {
    title: string
    description: string
  }
}

export interface ClientsCatalog {
  closeDialog: string
  list: {
    eyebrow: string
    title: string
    description: string
    newClient: string
    searchLabel: string
    searchPlaceholder: string
    activeFilter: string
    activeTrue: string
    activeFalse: string
    activeAll: string
    legalName: string
    tradeName: string
    rfc: string
    primaryContact: string
    currency: string
    status: string
    active: string
    inactive: string
    empty: string
    emptyFiltered: string
    loading: string
    retry: string
    previous: string
    next: string
    page: string
    results: string
    errorTitle: string
  }
  form: {
    createTitle: string
    editTitle: string
    createDescription: string
    editDescription: string
    back: string
    fiscal: string
    commercial: string
    address: string
    rfc: string
    rfcHint: string
    legalName: string
    taxRegime: string
    taxRegimePlaceholder: string
    fiscalPostalCode: string
    cfdiUse: string
    cfdiUsePlaceholder: string
    tradeName: string
    email: string
    phoneCountryCode: string
    phone: string
    phoneHint: string
    currency: string
    paymentTermsDays: string
    paymentTermsHint: string
    paymentTermsPlaceholder: string
    paymentDays: {
      d30: string
      d60: string
      d90: string
      d120: string
    }
    quotePrefix: string
    quotePrefixHint: string
    notes: string
    street: string
    exteriorNumber: string
    interiorNumber: string
    colonia: string
    city: string
    state: string
    country: string
    postalCode: string
    save: string
    saving: string
    cancel: string
    csfTitle: string
    csfBody: string
    csfButton: string
    csfReading: string
    csfDone: string
    csfExisting: string
    csfCompareTitle: string
    csfCompareBody: string
    csfField: string
    csfCurrent: string
    csfCertificate: string
    csfApply: string
    csfNoChanges: string
    logoTitle: string
    logoHint: string
    logoChoose: string
    logoEmpty: string
    catalogError: string
    noChanges: string
    loading: string
  }
  validation: {
    rfc: string
    rfcDate: string
    legalName: string
    taxRegime: string
    taxRegimePerson: string
    fiscalPostalCode: string
    cfdiUse: string
    cfdiUsePerson: string
    tradeName: string
    email: string
    phonePair: string
    phoneCode: string
    phone: string
    currency: string
    paymentTerms: string
    quotePrefix: string
    notes: string
    country: string
    street: string
    exteriorNumber: string
    interiorNumber: string
    colonia: string
    city: string
    state: string
    postalCode: string
    contactName: string
    contactPosition: string
    contactEmail: string
    contactPhone: string
  }
  /**
   * Translations for `VALIDATION_ERROR` `details[].code`.
   * An unknown code falls back to the server `message`.
   */
  detailCodes: {
    REQUIRED: string
    TOO_LONG: string
    INVALID_TYPE: string
    EMAIL_INVALID: string
    PHONE_COUNTRY_CODE_INVALID: string
    PHONE_INVALID: string
    CONTACT_PHONE_INVALID: string
    QUOTE_PREFIX_INVALID: string
    COUNTRY_INVALID: string
    POSTAL_CODE_INVALID: string
    INVALID_ENUM: string
    OUT_OF_RANGE: string
    VERSION_INVALID: string
    UNRECOGNIZED_KEY: string
    PHONE_PAIR_REQUIRED: string
    INVALID_UUID: string
    AT_LEAST_ONE_FIELD: string
    RFC_INVALID_FORMAT: string
    RFC_INVALID_DATE: string
    TAX_REGIME_INVALID: string
    CFDI_USE_INVALID: string
    TAX_REGIME_NOT_APPLICABLE: string
    CFDI_USE_NOT_APPLICABLE: string
  }
  errors: {
    rfcExists: string
    quotePrefixExists: string
    versionConflict: string
    reload: string
    network: string
    forbidden: string
    notFound: string
    unknown: string
    alreadyInactive: string
    alreadyActive: string
    logoTooLarge: string
    logoUnsupported: string
    logoNotFound: string
    primaryConflict: string
    contactNotFound: string
    validation: string
    logoEmpty: string
  }
  detail: {
    edit: string
    deactivate: string
    reactivate: string
    deactivateTitle: string
    deactivateBody: string
    reactivateTitle: string
    reactivateBody: string
    confirm: string
    cancel: string
    working: string
    fiscal: string
    commercial: string
    address: string
    contacts: string
    contactsEmpty: string
    addContact: string
    editContact: string
    deleteContact: string
    deleteContactTitle: string
    deleteContactBody: string
    markPrimary: string
    primary: string
    name: string
    position: string
    email: string
    phone: string
    logo: string
    logoEmpty: string
    logoHint: string
    uploadLogo: string
    replaceLogo: string
    deleteLogo: string
    deleteLogoTitle: string
    deleteLogoBody: string
    uploading: string
    paymentTerms: string
    days: string
    notes: string
    loading: string
    backToList: string
    none: string
  }
  contactForm: {
    createTitle: string
    editTitle: string
    name: string
    position: string
    email: string
    phone: string
    phoneHint: string
    isPrimary: string
    save: string
    saving: string
    cancel: string
  }
}

export interface AssemblyCatalog {
  date: string
  quoteData: string
  quoteDataHint: string
  quantity: string
  sellRate: string
  buyRate: string
  buyRateHint: string
  paymentTerms: string
  paymentTermsHint: string
  terms: {
    net_30: string
    net_60: string
    net_90: string
    net_120: string
  }
  currencyHint: string
  showVatLegend: string
  showVatLegendHint: string
  addVat: string
  addVatHint: string
  ivaLocked: string
  addCard: string
  editCard: string
  removeCard: string
  cardsTitle: string
  cardName: string
  cardsEmpty: string
  issuedOn: string
  isrComponents: string
  dhlComponents: string
  isrPcb: string
  dhlPcb: string
  isrAssembly: string
  dhlAssembly: string
  dhlAssemblyHint: string
  isrComponentsHint: string
  generate: string
  previewTitle: string
  previewEmpty: string
  addComponents: string
  addPcb: string
  addAssembly: string
  factors: string
  ivaFactor: string
  isrFactor: string
  dhlCost: string
  ajComponents: string
  ajDigikey: string
  ajPcb: string
  releaseFactor: string
  ajAssembly: string
  componentsTitle: string
  componentsHint: string
  excelName: string
  mpnCount: string
  unavailableCount: string
  leadTime: string
  mouserCost: string
  mouserIva: string
  mouserAj: string
  totalComponentsUsd: string
  totalComponentsCurrency: string
  perComponent: string
  blockGeneral: string
  blockFactors: string
  blockCosts: string
  blockTotals: string
  mouserGroup: string
  digikeyTitle: string
  digikeyHint: string
  digikeyCost: string
  digikeyTax: string
  digikeyAj: string
  addDigikey: string
  removeDigikey: string
  captureCurrency: string
  digikeyEmpty: string
  pcbTitle: string
  pcbHint: string
  pcbName: string
  layers: string
  size: string
  color: string
  imageName: string
  chooseFile: string
  purchaseCost: string
  shippingCost: string
  taxUsd: string
  releaseUsd: string
  pcbTotalUsd: string
  pcbAjUsd: string
  assemblyTitle: string
  assemblyHint: string
  serviceName: string
  mpn: string
  smt: string
  th: string
  assemblyCost: string
  assemblyAjUsd: string
  totalUsd: string
  totalInCurrency: string
  perPiece: string
  perPcb: string
  perAssembly: string
  usdTag: string
  layerEmpty: string
  colorEmpty: string
  pcbLayers: {
    l2: string
    l4: string
    l6: string
    l8: string
    l10: string
  }
  assemblyLayers: {
    l1: string
    l2: string
  }
  colors: {
    green: string
    purple: string
    red: string
    yellow: string
    blue: string
    white: string
    black: string
  }
  calcLines: string
  calcLinesHint: string
  manualItems: string
  manualItemsHint: string
  summary: string
  summaryHint: string
  sectionComponents: string
  sectionPcb: string
  sectionAssembly: string
  freeLines: string
  grandTotal: string
  excluded: string
  rateLoading: string
  rateFrankfurter: string
  rateCached: string
  rateManual: string
  rateUnavailable: string
  previewLoading: string
  previewIncomplete: string
  previewError: string
  vatLegend: string
  sourceManual: string
  sourceCalc: string
  profileHint: string
  profileDefaults: string
  sellLocked: string
}

export interface QuotesCatalog {
  closeDialog: string
  list: {
    eyebrow: string
    title: string
    description: string
    newQuote: string
    searchLabel: string
    searchPlaceholder: string
    statusFilter: string
    typeFilter: string
    clientFilter: string
    clientPlaceholder: string
    clearClient: string
    allStatuses: string
    allTypes: string
    folio: string
    client: string
    project: string
    type: string
    status: string
    total: string
    validUntil: string
    updated: string
    empty: string
    emptyFiltered: string
    loading: string
    retry: string
    previous: string
    next: string
    page: string
    results: string
    errorTitle: string
  }
  status: {
    draft: string
    sent: string
    accepted: string
    rejected: string
    expired: string
  }
  type: {
    assemblies: string
    projects: string
    services_material: string
  }
  assembly: AssemblyCatalog
  form: {
    createTitle: string
    editTitle: string
    createDescription: string
    editDescription: string
    back: string
    clientHint: string
    clientInactive: string
    clientFirst: string
    changeClient: string
    searching: string
    noClients: string
    contactsLoading: string
    contactsUnavailable: string
    type: string
    generalInfo: string
    projectName: string
    requestedBy: string
    requestedByManual: string
    requestedByHint: string
    name: string
    email: string
    attentionTo: string
    attentionHint: string
    currency: string
    exchangeRate: string
    exchangeHint: string
    deliveryTime: string
    validUntil: string
    notes: string
    includeVat: string
    vatRate: string
    vatHint: string
    items: string
    itemNo: string
    image: string
    isrFactor: string
    ajFactor: string
    description: string
    quantity: string
    unitPrice: string
    lineTotal: string
    addItem: string
    removeItem: string
    moveUp: string
    moveDown: string
    preview: string
    previewHint: string
    subtotal: string
    vat: string
    total: string
    noVat: string
    save: string
    saving: string
    cancel: string
    loading: string
    notDraftTitle: string
    notDraftBody: string
    openDetail: string
  }
  validation: {
    client: string
    type: string
    projectName: string
    attentionTo: string
    requestedByName: string
    requestedByEmail: string
    currency: string
    exchangeRate: string
    deliveryTime: string
    deliveryDays: string
    validUntil: string
    notes: string
    vatRate: string
    itemDescription: string
    itemQuantity: string
    itemUnitPrice: string
    tooManyItems: string
    overflow: string
    assemblyQuantity: string
    assemblyMoney: string
    assemblyFactor: string
    required: string
    positive: string
    maxDecimals2: string
    maxDecimals4: string
    maxDecimals6: string
    invalidDecimal: string
    tooManyDigits: string
    review: string
    assemblyCount: string
    assemblyText: string
    assemblyDigikey: string
    assemblyCards: string
    assemblyTerms: string
    usdSellOne: string
  }
  /**
   * Translations for `VALIDATION_ERROR` `details[].code`.
   * An unknown code uses `UNKNOWN_DETAIL`. Server `message` text is never shown.
   */
  detailCodes: {
    REQUIRED: string
    TOO_LONG: string
    INVALID_TYPE: string
    EMAIL_INVALID: string
    INVALID_ENUM: string
    INVALID_UUID: string
    VERSION_INVALID: string
    UNRECOGNIZED_KEY: string
    AT_LEAST_ONE_FIELD: string
    OUT_OF_RANGE: string
    INVALID_DECIMAL: string
    TOO_MANY_DECIMALS: string
    TOO_MANY_DIGITS: string
    QUANTITY_NOT_POSITIVE: string
    EXCHANGE_RATE_NOT_POSITIVE: string
    VAT_RATE_OUT_OF_RANGE: string
    DATE_INVALID: string
    TOO_MANY_ITEMS: string
    CONTACT_NOT_ON_CLIENT: string
    CONTACT_SNAPSHOT_LOCKED: string
    LINE_TOTAL_OVERFLOW: string
    TOTAL_OVERFLOW: string
    TOO_MANY_DIGIKEY_ITEMS: string
    EXCHANGE_RATE_DATE_REQUIRED: string
    EXCHANGE_RATE_DATE_NOT_ALLOWED: string
    ASSEMBLY_REQUIRES_TYPE: string
    ASSEMBLY_CURRENCY_REQUIRED: string
    USD_SELL_RATE_MUST_BE_ONE: string
    EXCHANGE_RATE_MISMATCH: string
    ASSEMBLY_TOTAL_OVERFLOW: string
    UNIT_PRICE_UNRESOLVED: string
    ASSEMBLY_RECALC_REQUIRED: string
    LINE_IMAGE_TOO_LARGE: string
    LINE_IMAGE_TYPE: string
    LINE_IMAGE_NOT_ALLOWED: string
    LINE_IMAGE_REQUIRED: string
    IVA_FACTOR_MISMATCH: string
    LINE_QUOTE_REQUIRES_TYPE: string
    LINE_QUOTE_CURRENCY_REQUIRED: string
    LINE_QUOTE_RECALC_REQUIRED: string
    LINE_QUOTE_TOTAL_OVERFLOW: string
    ONE_CALCULATOR: string
    UNKNOWN_DETAIL: string
  }
  errors: {
    versionConflict: string
    reload: string
    network: string
    forbidden: string
    notFound: string
    clientNotFound: string
    unknown: string
    validation: string
    exchangeUnavailable: string
    clientInactive: string
    notEditable: string
    notDeletable: string
    empty: string
    expired: string
    invalidTransition: string
    folioExists: string
    concurrentUpdate: string
    hasDeliveryOrder: string
    certificatePrefixInvalid: string
    certificatePrefixTaken: string
    orderFolioExists: string
  }
  detail: {
    backToList: string
    loading: string
    edit: string
    viewPreview: string
    send: string
    accept: string
    reject: string
    revert: string
    copy: string
    delete: string
    confirm: string
    cancel: string
    working: string
    deleteTitle: string
    deleteBody: string
    viewDeliveryOrder: string
    createDeliveryOrder: string
    acceptDialog: {
      title: string
      orderNumber: string
      placeholder: string
      cancel: string
      submit: string
      working: string
      required: string
      tooLong: string
      exists: string
    }
    rejectTitle: string
    rejectBody: string
    expiredAccept: string
    emptySend: string
    readOnly: string
    client: string
    project: string
    type: string
    attentionTo: string
    requestedBy: string
    currency: string
    exchangeRate: string
    deliveryTime: string
    validUntil: string
    notes: string
    items: string
    itemsEmpty: string
    description: string
    quantity: string
    unitPrice: string
    lineTotal: string
    subtotal: string
    vat: string
    total: string
    noVat: string
    timeline: string
    timelineEmpty: string
    sentAt: string
    sentBy: string
    sentOn: string
    acceptedAt: string
    acceptedBy: string
    acceptedOn: string
    rejectedAt: string
    rejectedBy: string
    rejectedOn: string
    createdAt: string
    createdBy: string
    createdOn: string
    updatedAt: string
    updatedBy: string
    updatedOn: string
    none: string
  }
  clientSection: {
    title: string
    description: string
    newQuote: string
    viewAll: string
    empty: string
    loading: string
    error: string
    folio: string
    project: string
    status: string
    total: string
    updated: string
  }
  notice: {
    saved: string
    saveBeforePdf: string
    previewWillUpdate: string
    copied: string
    accepted: string
    sent: string
    rejected: string
    reverted: string
  }
}

export interface DeliveryOrdersCatalog {
  closeDialog: string
  list: {
    eyebrow: string
    title: string
    description: string
    searchLabel: string
    searchPlaceholder: string
    statusFilter: string
    clientFilter: string
    clientPlaceholder: string
    clearClient: string
    allStatuses: string
    folio: string
    client: string
    clientPo: string
    priority: string
    dates: string
    startDate: string
    dueDate: string
    progress: string
    status: string
    empty: string
    emptyFiltered: string
    loading: string
    retry: string
    previous: string
    next: string
    page: string
    results: string
    errorTitle: string
    newOrder: string
    orderNumber: string
  }
  status: {
    pending: string
    partial: string
    completed: string
    cancelled: string
  }
  priority: {
    high: string
    medium: string
    low: string
  }
  detail: {
    backToList: string
    loading: string
    edit: string
    deliver: string
    deliverDisabled: string
    cancelOrder: string
    cancelTitle: string
    cancelBody: string
    confirm: string
    cancel: string
    working: string
    client: string
    sourceQuote: string
    viewQuote: string
    clientPo: string
    startDate: string
    dueDate: string
    priority: string
    address: string
    requestedBy: string
    currency: string
    notes: string
    certificatePrefix: string
    lines: string
    description: string
    ordered: string
    delivered: string
    pending: string
    unitPrice: string
    lineTotal: string
    colonia: string
    quantity: string
    newCertificate: string
    editCertificate: string
    deleteCertificate: string
    preview: string
    deleteTitle: string
    deleteBody: string
    certificates: string
    certificatesEmpty: string
    certificateFolio: string
    purchaseOrder: string
    certificateDate: string
    receivedBy: string
    sender: string
    subtotal: string
    vat: string
    total: string
    noVat: string
    none: string
    unknownUser: string
  }
  edit: {
    title: string
    save: string
    saving: string
    cancel: string
    clientPo: string
    clientPoHint: string
    startDate: string
    dueDate: string
    dueHint: string
    priority: string
    country: string
    state: string
    city: string
    street: string
    postalCode: string
    colonia: string
    requestedBy: string
    email: string
    notes: string
    certificatePrefix: string
    certificatePrefixHint: string
    certificatePrefixLocked: string
    noChanges: string
  }
  deliver: {
    title: string
    description: string
    back: string
    loading: string
    deliveryDate: string
    receivedBy: string
    receivedByHint: string
    notes: string
    overrideAddress: string
    country: string
    state: string
    city: string
    street: string
    postalCode: string
    lines: string
    descriptionLabel: string
    ordered: string
    pending: string
    quantity: string
    fillPending: string
    maxHint: string
    preview: string
    previewHint: string
    subtotal: string
    vat: string
    total: string
    noVat: string
    submit: string
    submitting: string
    disabled: string
    noPending: string
  }
  certificate: {
    back: string
    loading: string
    folio: string
    date: string
    address: string
    receivedBy: string
    sender: string
    notes: string
    progressNote: string
    lines: string
    description: string
    quantity: string
    unitPrice: string
    lineTotal: string
    subtotal: string
    vat: string
    total: string
    noVat: string
    none: string
    unknownUser: string
  }
  validation: {
    clientPoNumber: string
    startDate: string
    dueDate: string
    dueBeforeStart: string
    priority: string
    country: string
    state: string
    city: string
    street: string
    postalCode: string
    colonia: string
    requestedByName: string
    requestedByEmail: string
    notes: string
    certificatePrefix: string
    paymentTermsDays: string
    deliveryDate: string
    receivedBy: string
    quantity: string
    exceedsPending: string
    atLeastOneLine: string
    overflow: string
  }
  detailCodes: {
    REQUIRED: string
    TOO_LONG: string
    INVALID_TYPE: string
    INVALID_ENUM: string
    INVALID_UUID: string
    VERSION_INVALID: string
    UNRECOGNIZED_KEY: string
    AT_LEAST_ONE_FIELD: string
    OUT_OF_RANGE: string
    INVALID_DECIMAL: string
    TOO_MANY_DECIMALS: string
    TOO_MANY_DIGITS: string
    QUANTITY_NOT_POSITIVE: string
    DATE_INVALID: string
    DUE_BEFORE_START: string
    CERTIFICATE_PREFIX_INVALID: string
    COUNTRY_INVALID: string
    AT_LEAST_ONE_LINE: string
    TOO_MANY_ITEMS: string
    DUPLICATE_ORDER_LINE: string
    ORDER_LINE_NOT_FOUND: string
    TOTAL_OVERFLOW: string
  }
  errors: {
    versionConflict: string
    reload: string
    retry: string
    network: string
    forbidden: string
    notFound: string
    deliveryNotFound: string
    unknown: string
    validation: string
    cancelled: string
    alreadyCancelled: string
    hasDeliveries: string
    completed: string
    prefixLocked: string
    prefixTaken: string
    prefixInvalid: string
    quantityExceeds: string
    certificateFolioExists: string
    concurrentUpdate: string
    orderNumberExists: string
    clientInactive: string
    clientNotFound: string
    dueBeforeStart: string
  }
  formErrors: {
    required: string
    orderNumber: string
    prefix: string
    description: string
    quantity: string
    unitPrice: string
    date: string
    dueBeforeStart: string
    priority: string
    country: string
    tooLong: string
    atLeastOneLine: string
    duplicateLine: string
    wholeQuantity: string
    paymentTerms: string
  }
  manual: {
    title: string
    editTitle: string
    save: string
    saving: string
    cancel: string
    orderNumber: string
    prefix: string
    description: string
    quantity: string
    unitPrice: string
    startDate: string
    endDate: string
    requestedBy: string
    email: string
    currency: string
    priority: string
    country: string
    state: string
    city: string
    street: string
    postalCode: string
    colonia: string
    purchaseOrder: string
    lines: string
    vatIncluded: string
    paymentTerms: string
    orderNumberPlaceholder: string
    yes: string
    no: string
  }
  certificateForm: {
    title: string
    editTitle: string
    date: string
    folio: string
    purchaseOrder: string
    deliverTo: string
    companyName: string
    orderedBy: string
    validatedBy: string
    notes: string
    related: string
    products: string
    item: string
    quantity: string
    description: string
    unitPrice: string
    amount: string
    addItem: string
    removeItem: string
    moveUp: string
    moveDown: string
    save: string
    saving: string
    cancel: string
    empty: string
    back: string
  }
  document: {
    title: string
    folio: string
    date: string
    companyName: string
    orderedBy: string
    purchaseOrder: string
    deliverTo: string
    products: string
    item: string
    quantity: string
    description: string
    unitPrice: string
    amount: string
    subtotal: string
    vat: string
    total: string
    note: string
    signed: string
    email: string
    signedDate: string
    related: string
    received: string
    signature: string
    contact: string
  }
  notice: {
    updated: string
    cancelled: string
    delivered: string
  }
}

export interface DashboardCatalog {
  title: string
  kpis: Record<'drafts' | 'sent' | 'expiring' | 'openOrders', { label: string; caption: string }>
  attention: string
  overdueOne: string
  overdueMany: string
  overdueLink: string
  expiringTitle: string
  client: string
  folio: string
  amount: string
  daysLeft: string
  today: string
  oneDay: string
  days: string
  expiringEmpty: string
  openOrdersTitle: string
  orderNumber: string
  status: string
  progress: string
  openOrdersEmpty: string
  amountsTitle: string
  sentQuotes: string
  pendingDelivery: string
  receivable: string
  overdueAmountsOne: string
  overdueAmountsMany: string
  rate: string
  closingTitle: string
  closingCaption: string
  closingEmpty: string
  activityTitle: string
  activity: Record<'quote_sent' | 'quote_accepted' | 'quote_rejected' | 'order_created' | 'certificate_issued', string>
  activityEmpty: string
  time: { now: string; minutes: string; hours: string; yesterday: string; days: string }
  loading: string
  loadError: string
  retry: string
}

export interface ReceivablesCatalog {
  eyebrow: string
  title: string
  addDebt: string
  manualBadge: string
  total: string
  owed: string
  rate: string
  search: string
  searchPlaceholder: string
  status: string
  filters: Record<'all' | 'pending' | 'paid' | 'overdue', string>
  group: string
  groupNone: string
  groupClient: string
  countOne: string
  countMany: string
  groupBalance: string
  columns: {
    client: string
    orderNumber: string
    cost: string
    invoiceMonth: string
    invoice: string
    paid: string
    balance: string
    isPaid: string
    complement: string
    estimate: string
  }
  overdue: string
  empty: string
  emptyFiltered: string
  months: readonly string[]
  loading: string
  loadError: string
  retry: string
  createModal: {
    title: string
    close: string
    client: string
    clientPlaceholder: string
    loadingClients: string
    clientsError: string
    reference: string
    referencePlaceholder: string
    currency: string
    total: string
    invoiceMonth: string
    terms: string
    invoice: string
    complement: string
    optional: string
    cancel: string
    save: string
    saving: string
    created: string
    errors: {
      client: string
      reference: string
      referenceTooLong: string
      total: string
      terms: string
      tooLong: string
      generic: string
    }
  }
  panel: {
    orderNumber: string
    manualTitle: string
    close: string
    invoice: string
    complement: string
    isPaid: string
    invoiceMonth: string
    terms: string
    termsDays: string
    estimate: string
    payments: string
    addPayment: string
    date: string
    amount: string
    removePayment: string
    noPayments: string
    total: string
    paidAmount: string
    balance: string
    cancel: string
    save: string
    saving: string
    saved: string
    link: {
      title: string
      orderLabel: string
      selectPlaceholder: string
      noOrders: string
      previewTitle: string
      orderTotal: string
      paymentsToTransfer: string
      noPaymentsToTransfer: string
      resultingPaid: string
      invoiceTransfer: string
      invoiceKept: string
      invoiceKeptNote: string
      complementTransfer: string
      complementKept: string
      complementKeptNote: string
      resultingBalance: string
      confirm: string
      linking: string
      linked: string
      exceedsError: string
      genericError: string
    }
    errors: {
      amount: string
      date: string
      exceeds: string
      tooLong: string
      versionConflict: string
      generic: string
    }
  }
}

export interface Catalogs {
  common: CommonCatalog
  navigation: NavigationCatalog
  home: HomeCatalog
  company: CompanyCatalog
  app: AppCatalog
  auth: AuthCatalog
  clients: ClientsCatalog
  quotes: QuotesCatalog
  deliveryOrders: DeliveryOrdersCatalog
  dashboard: DashboardCatalog
  receivables: ReceivablesCatalog
}
