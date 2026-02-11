import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, useAnimations, useFBX } from "@react-three/drei";
import * as THREE from "three";
import { getLipsyncManager, VISEMES } from "@/lib/lipsync";

interface AvatarProps {
    position?: [number, number, number];
    scale?: number;
}

/**
 * Set of vowel viseme strings — vowels get slower smoothing for
 * more natural mouth movement (matching the reference demo).
 */
const VOWEL_VISEMES = new Set([
    VISEMES.aa, VISEMES.E, VISEMES.I, VISEMES.O, VISEMES.U,
]);

export function Avatar({ position = [0, -3.5, 5], scale = 3 }: AvatarProps) {
    const { scene } = useGLTF("/models/674d75af3c0313725248ed0d.glb");
    const { animations: idleAnimation } = useFBX("/animations/Idle.fbx");
    const group = useRef<THREE.Group>(null);
    const { actions } = useAnimations(idleAnimation, group);
    const [isBlinking, setIsBlinking] = useState(false);

    const skinnedMeshes = useMemo(() => {
        const meshes: THREE.SkinnedMesh[] = [];
        scene.traverse((child) => {
            if (child instanceof THREE.SkinnedMesh && child.morphTargetDictionary) {
                meshes.push(child);
            }
        });
        return meshes;
    }, [scene]);

    useEffect(() => {
        const idleAction = actions.Idle || actions[Object.keys(actions)[0]];
        if (idleAction) {
            idleAction.reset().fadeIn(0.5).play();
        }
        return () => {
            if (idleAction) {
                idleAction.fadeOut(0.5);
            }
        };
    }, [actions]);

    useEffect(() => {
        let blinkTimeout: ReturnType<typeof setTimeout>;
        const scheduleBlink = () => {
            blinkTimeout = setTimeout(() => {
                setIsBlinking(true);
                setTimeout(() => {
                    setIsBlinking(false);
                    scheduleBlink();
                }, 200);
            }, THREE.MathUtils.randInt(2000, 5000));
        };
        scheduleBlink();
        return () => clearTimeout(blinkTimeout);
    }, []);

    const lerpMorphTarget = (target: string, value: number, speed: number) => {
        skinnedMeshes.forEach((mesh) => {
            const index = mesh.morphTargetDictionary?.[target];
            if (index !== undefined && mesh.morphTargetInfluences) {
                mesh.morphTargetInfluences[index] = THREE.MathUtils.lerp(
                    mesh.morphTargetInfluences[index],
                    value,
                    speed
                );
            }
        });
    };

    useFrame(() => {
        // Blinking
        lerpMorphTarget("eyeBlinkLeft", isBlinking ? 1 : 0, 0.5);
        lerpMorphTarget("eyeBlinkRight", isBlinking ? 1 : 0, 0.5);

        // LIPSYNC
        // getLipsyncManager() returns null on SSR or before the library loads.
        // Once loaded and connectAudio() was called, processAudio() analyses
        // the current audio buffer and updates the viseme.
        const mgr = getLipsyncManager();
        if (!mgr) return;

        mgr.processAudio();
        const currentViseme = mgr.viseme;
        const isVowel = VOWEL_VISEMES.has(currentViseme as string);

        // Smoothing values from the reference demo
        lerpMorphTarget(currentViseme as string, 1, isVowel ? 0.2 : 0.4);

        Object.values(VISEMES).forEach((v) => {
            if (v !== (currentViseme as string)) {
                lerpMorphTarget(v, 0, isVowel ? 0.1 : 0.2);
            }
        });
    });

    return (
        <group position={position} scale={scale} dispose={null} ref={group}>
            <primitive object={scene} />
        </group>
    );
}

useGLTF.preload("/models/674d75af3c0313725248ed0d.glb");
