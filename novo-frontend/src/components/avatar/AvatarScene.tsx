import { Suspense, memo } from "react";
import { Canvas } from "@react-three/fiber";
import { Experience } from "./Experience";
import { AvatarErrorBoundary } from "./AvatarErrorBoundary";

export const AvatarScene = memo(function AvatarScene() {
    return (
        <AvatarErrorBoundary>
            <div className="w-full h-full bg-[#2d2d2d]">
                <Canvas
                    shadows
                    camera={{ position: [0, 0, 8], fov: 42 }}
                    style={{ height: "100%", width: "100%" }}
                >
                    <Suspense fallback={null}>
                        <Experience />
                    </Suspense>
                </Canvas>
            </div>
        </AvatarErrorBoundary>
    );
});
