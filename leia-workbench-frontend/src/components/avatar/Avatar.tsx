import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, useAnimations, useFBX } from "@react-three/drei";
import * as THREE from "three";
import { lipsyncManager, VISEMES } from "../../lib/lipsync";

interface AvatarProps {
    position?: [number, number, number];
    scale?: number;
}

const VOWEL_VISEMES = new Set(["aa", "O", "U", "E", "I"]);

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
        const idleAction = actions["Idle"] || actions[Object.keys(actions)[0]];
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
        lerpMorphTarget("eyeBlinkLeft", isBlinking ? 1 : 0, 0.5);
        lerpMorphTarget("eyeBlinkRight", isBlinking ? 1 : 0, 0.5);

        lipsyncManager.processAudio();
        const currentViseme = lipsyncManager.viseme;
        const isMediaStreamConnected = lipsyncManager.isMediaStreamConnected();

        if (!isMediaStreamConnected) {
            Object.values(VISEMES).forEach((viseme) => {
                lerpMorphTarget(viseme as string, 0, 0.1);
            });
            return;
        }

        const smoothing = VOWEL_VISEMES.has(currentViseme) ? 0.15 : 0.3;
        lerpMorphTarget(currentViseme, 1, smoothing);

        Object.values(VISEMES).forEach((viseme) => {
            if (viseme !== currentViseme) {
                lerpMorphTarget(viseme as string, 0, smoothing * 0.5);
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
