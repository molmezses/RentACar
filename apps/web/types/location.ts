//Front tarafına bir lokasyonun hangi özelliklere sahip olduğunu TypeScripte tanıtıyotuz
//Union type:bir değişkenin yalnızca belirli değerler alabilmesi
export type LocationType =
    | "BRANCH"
    | "AIRPORT"
    | "HOTEL"
    | "OTHER";

export type Location = {
    id: string;
    name: string;
    type: LocationType;
    address: string | null;
    isActive: boolean;
    allowsPickup: boolean;
    allowsReturn: boolean;
    createdAt: string;
    updatedAt: string;
};

export type CreateLocationInput = {
    name: string;
    type: LocationType;
    address?: string | null;
    isActive?: boolean;
    allowsPickup?: boolean;
    allowsReturn?: boolean;
};

export type UpdateLocationInput =
    Partial<CreateLocationInput>;

export type LocationFormValues = {
    name: string;
    type: LocationType;
    address: string;
    isActive: boolean;
    allowsPickup: boolean;
    allowsReturn: boolean;
};

export type LocationListQuery = {
    page?: number;
    limit?: number;
    search?: string;
    type?: LocationType;
    isActive?: boolean;
    sortBy?: "name" | "createdAt";
    sortOrder?: "asc" | "desc";
};

export type LocationPagination = {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
};

export type LocationListResponse = {
    items: Location[];
    pagination: LocationPagination;
};