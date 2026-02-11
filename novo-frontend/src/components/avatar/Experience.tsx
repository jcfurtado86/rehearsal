import { Environment, useTexture } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useMemo } from "react";
import { Avatar } from "./Avatar";

const BACKGROUND_Z = -5;

export function Experience() {
    const texture = useTexture("/bg2.png");
    const { viewport, camera } = useThree();

    // Get viewport dimensions at the z-position of the background plane
    // This accounts for perspective camera distortion
    const viewportAtZ = viewport.getCurrentViewport(camera, [0, 0, BACKGROUND_Z]);

    // Calculate plane dimensions that maintain the image's aspect ratio
    // while covering the entire viewport (like CSS background-size: cover)
    const planeDimensions = useMemo(() => {
        if (!texture.image) return { width: viewportAtZ.width, height: viewportAtZ.height };

        const imageAspect = texture.image.width / texture.image.height;
        const viewportAspect = viewportAtZ.width / viewportAtZ.height;

        let width, height;

        // "Cover" behavior: scale to fill viewport while maintaining aspect ratio
        if (imageAspect > viewportAspect) {
            // Image is wider than viewport - fit height, let width overflow (clip sides)
            height = viewportAtZ.height;
            width = height * imageAspect;
        } else {
            // Image is taller than viewport - fit width, let height overflow (clip top/bottom)
            width = viewportAtZ.width;
            height = width / imageAspect;
        }

        return { width, height };
    }, [texture.image, viewportAtZ.width, viewportAtZ.height]);

    return (
        <>
            <Avatar position={[0, -5, 5]} scale={3} />
            <Environment preset="sunset" />

            {/* Background plane positioned behind everything */}
            <mesh position={[0, 0, BACKGROUND_Z]}>
                <planeGeometry args={[planeDimensions.width, planeDimensions.height]} />
                <meshBasicMaterial map={texture} toneMapped={false} />
            </mesh>
        </>
    );
}
