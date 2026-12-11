"""
PyTorch Temporal Anomaly Scoring Model & MIL Ranking Loss for SafeGrid AI.

Architecture:
  - Temporal Conv1D encoder over 32-dim motion/appearance segment features
  - Residual MLP anomaly scoring head producing segment-level anomaly scores in [0, 1]
  - Supports Multiple Instance Learning (MIL) ranking loss (Sultani et al., CVPR 2018)
    for video-level training labels without requiring frame-level training timestamps.
"""

from __future__ import annotations

from typing import Tuple
import torch
import torch.nn as nn
import torch.nn.functional as F


class TemporalAnomalyNet(nn.Module):
    def __init__(self, input_dim: int = 32, hidden_dim: int = 64, dropout: float = 0.2):
        super().__init__()
        self.input_proj = nn.Sequential(
            nn.Linear(input_dim, hidden_dim),
            nn.LayerNorm(hidden_dim),
            nn.GELU(),
            nn.Dropout(dropout),
        )
        self.temporal_conv = nn.Conv1d(
            in_channels=hidden_dim,
            out_channels=hidden_dim,
            kernel_size=3,
            padding=1,
        )
        self.head = nn.Sequential(
            nn.Linear(hidden_dim, 32),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(32, 1),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        """
        Args:
            x: Tensor of shape [B, T, D] or [T, D]
        Returns:
            scores: Tensor of shape [B, T] or [T] in [0, 1]
        """
        squeeze_batch = False
        if x.dim() == 2:
            x = x.unsqueeze(0)
            squeeze_batch = True

        h = self.input_proj(x)  # [B, T, H]
        h_conv = F.gelu(self.temporal_conv(h.transpose(1, 2)).transpose(1, 2))
        h_fused = h + 0.5 * h_conv
        logits = self.head(h_fused).squeeze(-1)  # [B, T]
        scores = torch.sigmoid(logits)
        return scores.squeeze(0) if squeeze_batch else scores


def mil_ranking_loss(
    anomaly_scores: torch.Tensor,
    normal_scores: torch.Tensor,
    lambda_smooth: float = 8e-5,
    lambda_sparse: float = 8e-5,
) -> torch.Tensor:
    """
    Multiple Instance Learning hinge ranking loss for video-level labels:
    max_t(score_anom) should exceed max_t(score_norm) by margin 1.0,
    with temporal smoothness and sparsity regularization.
    """
    max_anom = anomaly_scores.max(dim=1).values
    max_norm = normal_scores.max(dim=1).values
    hinge = torch.clamp(1.0 - max_anom + max_norm, min=0.0).mean()

    if anomaly_scores.shape[1] > 1:
        smoothness = ((anomaly_scores[:, 1:] - anomaly_scores[:, :-1]) ** 2).sum(dim=1).mean()
    else:
        smoothness = torch.tensor(0.0, device=anomaly_scores.device)

    sparsity = anomaly_scores.sum(dim=1).mean()
    return hinge + lambda_smooth * smoothness + lambda_sparse * sparsity


def build_default_baseline_model(input_dim: int = 32) -> TemporalAnomalyNet:
    return TemporalAnomalyNet(input_dim=input_dim, hidden_dim=64, dropout=0.15)
