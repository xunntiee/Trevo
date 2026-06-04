import { Link } from "react-router-dom";
import { Fragment } from "react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

export type BreadcrumbCrumb = {
  /** Text hiển thị. */
  label: string;
  /** Path navigate đến. Bỏ trống = current page (không clickable). */
  to?: string;
};

type PageBreadcrumbProps = {
  /** Danh sách crumb từ gốc đến trang hiện tại. Item cuối thường KHÔNG có `to`. */
  items: BreadcrumbCrumb[];
  className?: string;
};

/**
 * Wrapper gọn cho shadcn Breadcrumb — render từ array thay vì JSX phức tạp.
 * Tự xử lý separator + current page marker.
 *
 * @example
 *   <PageBreadcrumb items={[
 *     { label: "Khách hàng", to: "/customers" },
 *     { label: customer.name },
 *   ]} />
 */
export function PageBreadcrumb({ items, className }: PageBreadcrumbProps) {
  if (items.length === 0) return null;

  return (
    <Breadcrumb className={className}>
      <BreadcrumbList>
        {items.map((crumb, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <Fragment key={`${crumb.label}-${idx}`}>
              <BreadcrumbItem>
                {isLast || !crumb.to ? (
                  <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link to={crumb.to}>{crumb.label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
              {!isLast ? <BreadcrumbSeparator /> : null}
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
