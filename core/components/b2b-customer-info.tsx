import { graphql, isB2BCustomer, withB2BData } from '~/lib/b2b';

const GetB2BCustomerQuery = graphql(`
  query GetB2BCustomer {
    customerInfo {
      userType
      userInfo {
        id
        email
        firstName
        lastName
        companyRoleName
      }
      permissions {
        code
        permissionLevel
      }
    }
  }
`);

interface B2BCustomerData {
  customerInfo?: {
    userType: number;
    userInfo?: {
      id: number;
      email: string;
      firstName: string;
      lastName: string;
      companyRoleName?: string;
    };
    permissions?: Array<{
      code: string;
      permissionLevel: number;
    }>;
  };
}

export async function B2BCustomerInfo() {
  const isB2B = await isB2BCustomer();

  if (!isB2B) {
    return null;
  }

  const data = await withB2BData<B2BCustomerData>(GetB2BCustomerQuery);

  if (!data?.customerInfo?.userInfo) {
    return null;
  }

  const { userInfo, userType, permissions } = data.customerInfo;

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
      <h3 className="mb-2 text-lg font-semibold">B2B Customer Information</h3>
      <dl className="space-y-1 text-sm">
        <div className="flex gap-2">
          <dt className="font-medium">Name:</dt>
          <dd>
            {userInfo.firstName} {userInfo.lastName}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="font-medium">Email:</dt>
          <dd>{userInfo.email}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="font-medium">User Type:</dt>
          <dd>
            {userType === 3 ? 'B2B User' : null}
            {userType === 2 ? 'BigCommerce User' : null}
            {userType !== 2 && userType !== 3 ? 'Unknown' : null}
          </dd>
        </div>
        {userInfo.companyRoleName ? (
          <div className="flex gap-2">
            <dt className="font-medium">Company Role:</dt>
            <dd>{userInfo.companyRoleName}</dd>
          </div>
        ) : null}
        {permissions && permissions.length > 0 ? (
          <div className="flex gap-2">
            <dt className="font-medium">Permissions:</dt>
            <dd>{permissions.length} permission(s)</dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}
