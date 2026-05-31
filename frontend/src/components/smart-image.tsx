import { ImageOff } from "lucide-react";
import {
  type ImgHTMLAttributes,
  type ReactNode,
  useEffect,
  useState,
} from "react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

type SmartImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "className"> & {
  containerClassName?: string;
  imgClassName?: string;
  skeletonClassName?: string;
  fallback?: ReactNode;
};

export function SmartImage({
  src,
  alt,
  containerClassName,
  imgClassName,
  skeletonClassName,
  fallback,
  loading = "lazy",
  decoding = "async",
  onLoad,
  onError,
  ...props
}: SmartImageProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setIsLoaded(false);
    setHasError(false);
  }, [src]);

  if (!src || hasError) {
    return (
      <div
        className={cn(
          "flex items-center justify-center overflow-hidden bg-muted/30 text-muted-foreground",
          containerClassName
        )}
      >
        {fallback ?? <ImageOff className="size-4" aria-hidden="true" />}
      </div>
    );
  }

  return (
    <div
      className={cn("relative overflow-hidden bg-muted/20", containerClassName)}
    >
      {!isLoaded ? (
        <Skeleton
          className={cn("absolute inset-0 h-full w-full rounded-none", skeletonClassName)}
        />
      ) : null}
      <img
        {...props}
        src={src}
        alt={alt}
        loading={loading}
        decoding={decoding}
        onLoad={(event) => {
          setIsLoaded(true);
          onLoad?.(event);
        }}
        onError={(event) => {
          setHasError(true);
          onError?.(event);
        }}
        className={cn(
          "block h-full w-full transition-opacity duration-200",
          isLoaded ? "opacity-100" : "opacity-0",
          imgClassName
        )}
      />
    </div>
  );
}
