import { useState } from "react";
import type { Optimizer } from "#/components/kmaxwell/MomentumFigure";
import TrainingFigure from "#/components/kmaxwell/TrainingFigure";
import MomentumFigure from "#/components/kmaxwell/MomentumFigure";
import HeavyBallFigure from "#/components/kmaxwell/HeavyBallFigure";
import BatchFigure from "#/components/kmaxwell/BatchFigure";

// Trusted article content exported from the author’s Notion draft.
// Equations use native MathML.

const pseudocode = `# per Muon 2-D param, step >= 1000:
for k, beta in enumerate(kmaxwell_decay_rates):  # 8 log-spaced τ in [3, 64]
    m[k].lerp_(g, 1 - beta)
frac = (step - 1000) / 2250
w = (1 - frac) * w_age58 + frac * w_age26        # mixture mean age 58 → 26
m_eff = sum(w[k] * m[k] for k in range(8))
update = g.lerp_(m_eff, mu)                       # Nesterov mix unchanged`;

export default function KMaxwellMomentum() {
  const [optimizer, setOptimizer] = useState<Optimizer>("muon");
  const [step, setStep] = useState(3160);
  const changeOptimizer = (next: Optimizer) => {
    setOptimizer(next);
    setStep(next === "muon" ? 3160 : 3065);
  };
  return (
    <>
      <div className="km-byline">
        <div>
          <p className="font-serif text-xl">Jack Neo Zheng* · Jeffrey Siedar Cheng*</p>
          <p className="mt-1 text-sm">*Authors listed in no particular order.</p>
          <p className="mt-1 text-sm">
            <a href="https://x.com/jacknzheng">@jacknzheng</a>,{" "}
            <a href="https://x.com/jeffreycider">@jeffreycider</a>
          </p>
        </div>
        <a className="inline-flex items-center gap-2" href="https://github.com/jacknzheng/kmaxwell-sota">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 16 16" fill="currentColor">
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.65 7.65 0 0 1 8 3.86c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
          </svg>
          Code
        </a>
      </div>

      <p>
        We believe momentum remains an under-optimized area of pre-training.
        While much recent research focuses on optimizer design, momentum often
        still uses a single exponential moving average (EMA) buffer with a fixed
        decay rate. K-Maxwell combines several such buffers and gradually shifts
        their weights during training.{" "}
        <a href="https://arxiv.org/abs/1412.6980">[1]</a>,{" "}
        <a href="https://arxiv.org/html/2409.03137">[2]</a>
      </p>

      <MomentumFigure
        key={optimizer}
        optimizer={optimizer}
        step={step}
        onOptimizerChange={changeOptimizer}
        onStepChange={setStep}
      />

      <h2 id="results">Results</h2>
      <p>
        We simultaneously set NanoGPT records for 2 different optimizers (Muon
        and MuonH but not SOAP) by tuning a single more-expressive momentum
        implementation. K-Maxwell reduces the required training steps by 90 on
        Muon (2.77%) and 60 on MuonH (1.92%). The same momentum method is used
        for both optimizers, with six buffers on MuonH and eight on Muon. On
        SOAP-Muon, the observed reduction is only 10 steps (0.37%) on the
        current world record, with no statistically significant improvement over
        its predecessor, Bi-Maxwell. We suspect this is due to an overlap in how
        momentum and SOAP-style preconditioning{" "}
        <a href="https://arxiv.org/abs/2409.11321">[6]</a> both address
        oscillations at the edge of stability.
      </p>

      <TrainingFigure
        optimizer={optimizer}
        step={step}
        onOptimizerChange={changeOptimizer}
      />

      <h2 id="experiment-design">Experiment design</h2>
      <p>With K-Maxwell, we test the hypothesis that more expressive momentum can accelerate convergence on modded-nanoGPT Track 3 optimization. This track measures how many optimizer steps are needed to reach below 3.28 validation loss.</p>
      <p>The setup is simple, we use approximately 2 billion FineWeb tokens, with 524,288 tokens per step and we train a 12-layer transformer using the Muon and MuonH optimizers.</p>
      <p>In our experiments, we compare single-EMA momentum, Bi-Maxwell’s fixed two-buffer mixture, and K-Maxwell’s six-buffer mixture with the MuonH optimizer and an eight-buffer mixture on the Muon optimizer. Within each optimizer comparison, we only change the momentum configuration, keeping the architecture, data, batch size, and other training settings fixed.</p>
      <p>To ensure our results are not just random variance, we test our final K-Maxwell configuration across eight seeds. We report the earliest shared checkpoint satisfying the benchmark’s rule, <strong>(3.28 − mean validation loss) × √8 ≥ 0.004</strong>, and separately test improvement over the baseline at matching step counts.</p>
      <p>After this, we also tested our configuration at larger batch sizes, which implies an increase in the number of tokens trained on - which we continue to use FineWeb for. Surprisingly, K-Maxwell retains an advantage at larger batch sizes while Bi-Maxwell approaches the matched Muon control with momentum turned off (µ = 0). This suggests that the annealed momentum mixture does more than dampen gradient noise, which increasing batch size adequately does.</p>

      <h2 id="what-is-momentum">What is momentum?</h2>
      <p>Momentum is an exponential moving average (EMA) of our past gradients, which we use to update our model parameters, after pre-conditioning our momentum values, with Muon, Adam or other optimizers. <a href="https://kellerjordan.github.io/posts/muon/">Muon (Jordan, 2024)</a>, <a href="https://arxiv.org/abs/1412.6980">[1]</a></p>
      <div className="article-equation article-equation-lines" aria-label="Single EMA momentum update">
        <div>vₜ = βvₜ₋₁ + (1 − β)∇L(θₜ)</div>
        <div>θₜ₊₁ = θₜ − ηvₜ</div>
      </div>
      <p className="article-equation-caption"><em>Single EMA momentum <a href="https://arxiv.org/abs/1412.6980">[1]</a>.</em></p>
      <h2 id="what-is-momentum-doing">What does momentum do?</h2>

      <p>
        Momentum is commonly conceived of as a heavy ball carrying us through
        small divots, saddle points and across flat regions of the loss surface.
      </p>
      <HeavyBallFigure />
      <p>
        While this is intuitively useful, momentum does much more - helping us
        converge faster when curvature differs greatly across our gradient
        directions, or in other words, our loss objective is poorly conditioned.
        You can observe this on the toy quadratic loss model above that is ill-conditioned.
        For a positive-definite Hessian, which describes our loss surface’s
        local curvature, we can describe the conditioning of the loss objective
        with the condition number, which is the ratio of its largest to smallest eigenvalues:
      </p>

      <div className="article-equation">
        <span className="katex">
          <math xmlns="http://www.w3.org/1998/Math/MathML" display="block">
            <semantics>
              <mrow>
                <mi>κ</mi>
                <mo>=</mo>
                <mstyle scriptlevel={0} displaystyle="true">
                  <mfrac>
                    <msub>
                      <mi>λ</mi>
                      <mrow>
                        <mi>m</mi>
                        <mi>a</mi>
                        <mi>x</mi>
                      </mrow>
                    </msub>
                    <msub>
                      <mi>λ</mi>
                      <mrow>
                        <mi>m</mi>
                        <mi>i</mi>
                        <mi>n</mi>
                      </mrow>
                    </msub>
                  </mfrac>
                </mstyle>
              </mrow>
              <annotation encoding="application/x-tex">
                {String.raw`\kappa =\dfrac{\lambda_{max}}{\lambda_{min}}`}
              </annotation>
            </semantics>
          </math>
        </span>
      </div>

      <p>
        To understand why momentum helps us converge faster, we can observe a
        simple example. For full-batch optimization of a convex quadratic loss,
        tuned Polyak momentum helps accelerate progress along directions of low
        curvature while damping oscillations along directions of high curvature,
        which occur at the <em>edge of stability</em>. In this simplified
        setting, it improves the convergence dependence on the condition number
        from κ to √κ. <a href="https://distill.pub/2017/momentum/">[7]</a>,{" "}
        <a href="https://doi.org/10.1016/0041-5553%2864%2990137-5">[8]</a>
      </p>
      <p>For a positive-definite quadratic with optimally tuned constant parameters, the asymptotic contraction factors for parameter error are:</p>
      <div className="article-equation article-equation-lines" aria-label="Optimal convergence rates">
        <div><span className="article-equation-label">Without momentum</span> ρ = (κ − 1) / (κ + 1)</div>
        <div><span className="article-equation-label">With Polyak momentum</span> ρ = (√κ − 1) / (√κ + 1)</div>
      </div>
      <p>Smaller ρ means faster convergence. Keep in mind these are parameter-error rates along a given eigenvector, they are not the per-step contraction factors for the loss itself. <a href="https://distill.pub/2017/momentum/">[7]</a></p>
      <div className="article-equation">
        <span className="katex">
          <math xmlns="http://www.w3.org/1998/Math/MathML" display="block">
            <mrow>
              <msub>
                <mi>v</mi>
                <mi>t</mi>
              </msub>
              <mo>=</mo>
              <mi>β</mi>
              <msub>
                <mi>v</mi>
                <mrow>
                  <mi>t</mi>
                  <mo>−</mo>
                  <mn>1</mn>
                </mrow>
              </msub>
              <mo>+</mo>
              <mo>∇</mo>
              <mi>L</mi>
              <mo>(</mo>
              <msub>
                <mi>θ</mi>
                <mi>t</mi>
              </msub>
              <mo>)</mo>
              <mo>,</mo>
              <mspace width="1em" />
              <msub>
                <mi>θ</mi>
                <mrow>
                  <mi>t</mi>
                  <mo>+</mo>
                  <mn>1</mn>
                </mrow>
              </msub>
              <mo>=</mo>
              <msub>
                <mi>θ</mi>
                <mi>t</mi>
              </msub>
              <mo>−</mo>
              <mi>η</mi>
              <msub>
                <mi>v</mi>
                <mi>t</mi>
              </msub>
            </mrow>
          </math>
        </span>
      </div>
      <p>
        <em>Polyak momentum.</em>{" "}
        <a href="https://doi.org/10.1016/0041-5553%2864%2990137-5">[8]</a>
      </p>

      <p>
        The intuition is that gradients along a low curvature direction tend to
        keep the same sign: +g, +g, …, so momentum accumulates along a
        persistent gradient direction. However, down high curvature directions,
        updates can overshoot due to the discretized learning rate of gradient
        descent, causing gradients to alternate: −g, +g, −g, +g. Averaging these
        opposing gradients dampens this oscillating motion, which is exactly
        what momentum does.
      </p>

      <p>
        Cohen et al. (2021) <a href="https://arxiv.org/abs/2103.00065">[9]</a>{" "}
        observed that, during full-batch neural network training, the largest
        Hessian eigenvalue often rises and then hovers near{" "}
        <span className="katex">
          <math xmlns="http://www.w3.org/1998/Math/MathML">
            <mrow>
              <mfrac>
                <mn>2</mn>
                <mi>η</mi>
              </mfrac>
            </mrow>
          </math>
        </span>
        , where{" "}
        <span className="katex">
          <math xmlns="http://www.w3.org/1998/Math/MathML">
            <mrow>
              <mi>η</mi>
            </mrow>
          </math>
        </span>{" "}
        is the learning rate. This is called training at the edge of stability,
        and we find that momentum permits us to take on larger learning rates
        which can speed up convergence.
      </p>

      <figure id="figure-1">
        <video
          controls
          playsInline
          preload="metadata"
          aria-label="Gradient descent converging or diverging on a quadratic loss"
          aria-describedby="figure-1-caption"
        >
          <source src="/images/k-maxwell/quadratic.mp4" type="video/mp4" />
          <a href="/images/k-maxwell/quadratic.mp4">
            Watch the gradient descent animation
          </a>
          .
        </video>
        <figcaption id="figure-1-caption">
          <strong>
            Figure 1. Convergence and divergence on a quadratic loss.
          </strong>{" "}
          With learning rate η and curvature S, gradient descent converges when
          S &lt; 2/η (left) and diverges when S &gt; 2/η (right). Animation from
          the{" "}
          <a href="https://centralflows.github.io/part1/">
            Central Flows companion website
          </a>{" "}
          <a href="#ref-19">[19]</a>; related edge-of-stability findings are
          discussed in <a href="#ref-9">[9]</a>.
        </figcaption>
      </figure>

      <p>
        For the standard Polyak update on a positive-definite quadratic loss,
        the new stability condition is{" "}
        <span className="katex">
          <math xmlns="http://www.w3.org/1998/Math/MathML">
            <mrow>
              <mn>0</mn>
              <mo>&lt;</mo>
              <mi>η</mi>
              <mo>&lt;</mo>
              <mfrac>
                <mrow>
                  <mn>2</mn>
                  <mo>+</mo>
                  <mn>2</mn>
                  <mi>β</mi>
                </mrow>
                <msub>
                  <mi>λ</mi>
                  <mrow>
                    <mi>m</mi>
                    <mi>a</mi>
                    <mi>x</mi>
                  </mrow>
                </msub>
              </mfrac>
            </mrow>
          </math>
        </span>
        , where{" "}
        <span className="katex">
          <math xmlns="http://www.w3.org/1998/Math/MathML">
            <mrow>
              <mi>β</mi>
            </mrow>
          </math>
        </span>{" "}
        is the momentum coefficient.{" "}
        <a href="https://distill.pub/2017/momentum/">[7]</a> In the experiments
        of Andreyev et al., large-batch momentum dynamics approach the
        optimizer-specific deterministic stability boundary, while smaller
        batches impose tighter stability constraints.{" "}
        <a href="https://arxiv.org/html/2604.14108v1">[17]</a>
      </p>

      <h2 id="k-maxwell-momentum">K-Maxwell momentum</h2>

      <p>K-Maxwell momentum extends Bi-Maxwell <a href="https://arxiv.org/abs/2608.22994">[10]</a> and AdEMAMix <a href="https://arxiv.org/html/2409.03137">[2]</a> using eight EMA buffers with logarithmically spaced timescales and fixed decay rates (β). AdEMAMix and Bi-Maxwell both use two EMA buffers, but AdEMAMix anneals from a shorter to a longer memory — the reverse of our annealing schedule and AdEMAMix also uses the Adam optimizer. AdEMAMix further anneals the β₃ decay rate itself over training, along with the relative weight of the longer memory EMA buffer to curb instability early on in training. Bi-Maxwell however, has a fixed memory kernel, and instead of just adding a weighted, longer memory EMA buffer, it does a weighted average of both the short and longer term memory.</p>
      <h3 className="article-equation-heading">AdEMAMix</h3>
      <div className="article-equation article-equation-lines">
        <div>m₁,ₜ = β₁m₁,ₜ₋₁ + (1 − β₁)gₜ</div>
        <div>m₂,ₜ = β₃(t)m₂,ₜ₋₁ + (1 − β₃(t))gₜ</div>
        <div>νₜ = β₂νₜ₋₁ + (1 − β₂)gₜ²</div>
        <div>m̂₁,ₜ = m₁,ₜ / (1 − β₁ᵗ),   ν̂ₜ = νₜ / (1 − β₂ᵗ)</div>
        <div>θₜ₊₁ = θₜ − ηₜ(m̂₁,ₜ + α(t)m₂,ₜ) / (√ν̂ₜ + ε)</div>
      </div>
      <p><em>Here m₁ and m₂ are the fast and slow gradient averages. ν averages squared gradients. Hats denote correction for zero initialization. α(t) controls the slow buffer’s contribution, β₃(t) controls its memory, and ε is a small constant. </em><a href="https://arxiv.org/html/2409.03137"><em>[2]</em></a></p>
      <h3 className="article-equation-heading">Bi-Maxwell, in the tuned Muon comparison</h3>
      <div className="article-equation article-equation-lines">
        <div>mᶠₜ = 0.85mᶠₜ₋₁ + 0.15gₜ</div>
        <div>mˢₜ = 0.98mˢₜ₋₁ + 0.02gₜ</div>
        <div>m̄ₜ = 0.4385mᶠₜ + 0.5615mˢₜ</div>
        <div>uₜ = (1 − µ)gₜ + µm̄ₜ</div>
      </div>
      <p>The fast and slow buffers use fixed decay rates and mixture weights after activation. µ is the unchanged Nesterov mixing coefficient. <a href="https://github.com/KellerJordan/modded-nanogpt/pull/340">Bi-Maxwell implementation</a></p>
      <p>In our variant, K-Maxwell, training begins with a single EMA buffer and switches to K-Maxwell at step 1000 for Muon and step 750 for MuonH. <a href="https://github.com/KellerJordan/modded-nanogpt/pull/357">[3]</a>, <a href="https://github.com/KellerJordan/modded-nanogpt/pull/359">[4]</a> This delays the introduction of longer-memory EMA buffers until after the earliest training steps. In the Muon configuration, we linearly interpolate the mixture weights from a mean age of 58 steps at the switch toward a mean age of 26 steps at step 3250. Mean age describes on average, the gradient age in the EMA buffer, weighted by each past gradient’s contribution. <a href="https://github.com/KellerJordan/modded-nanogpt/pull/357">[3]</a></p>

      <div className="article-equation">
        <span className="katex">
          <math xmlns="http://www.w3.org/1998/Math/MathML" display="block">
            <semantics>
              <mrow>
                <msub>
                  <mi>m</mi>
                  <mrow>
                    <mi>i</mi>
                    <mo separator="true">,</mo>
                    <mi>t</mi>
                  </mrow>
                </msub>
                <mo>=</mo>
                <msub>
                  <mi>β</mi>
                  <mi>i</mi>
                </msub>
                <msub>
                  <mi>m</mi>
                  <mrow>
                    <mi>i</mi>
                    <mo separator="true">,</mo>
                    <mi>t</mi>
                    <mo>−</mo>
                    <mn>1</mn>
                  </mrow>
                </msub>
                <mo>+</mo>
                <mo stretchy="false">(</mo>
                <mn>1</mn>
                <mo>−</mo>
                <msub>
                  <mi>β</mi>
                  <mi>i</mi>
                </msub>
                <mo stretchy="false">)</mo>
                <msub>
                  <mi>g</mi>
                  <mi>t</mi>
                </msub>
                <mo separator="true">,</mo>
                <mspace width="2em" />
                <msub>
                  <mover accent="true">
                    <mi>m</mi>
                    <mo>ˉ</mo>
                  </mover>
                  <mi>t</mi>
                </msub>
                <mo>=</mo>
                <munder>
                  <mo>∑</mo>
                  <mi>i</mi>
                </munder>
                <msub>
                  <mi>w</mi>
                  <mi>i</mi>
                </msub>
                <mo stretchy="false">(</mo>
                <mi>t</mi>
                <mo stretchy="false">)</mo>
                <msub>
                  <mi>m</mi>
                  <mrow>
                    <mi>i</mi>
                    <mo separator="true">,</mo>
                    <mi>t</mi>
                  </mrow>
                </msub>
              </mrow>
              <annotation encoding="application/x-tex">
                {String.raw`m_{i,t}=\beta_i m_{i,t-1}+(1-\beta_i)g_t,
\qquad
\bar m_t=\sum_i w_i(t)m_{i,t}`}
              </annotation>
            </semantics>
          </math>
        </span>
      </div>

      <p>
        The following pseudocode illustrates the annealed momentum after the
        switch step. Initialization and the surrounding optimizer are defined in
        the source trainer{" "}
        <a href="https://github.com/jacknzheng/kmaxwell-sota/blob/master/records/track_3_optimization/results/20260826_kmaxwell_3160/train_gpt_kmaxwell_anneal.py">
          [11]
        </a>
        .
      </p>

      <pre>
        <code className="language-python">{pseudocode}</code>
      </pre>

      <p>
        We use logarithmically spaced timescales to capture meaningfully
        different ranges of gradient history. Slower EMAs can act as low-pass
        filters{" "}
        <a href="https://www.dsprelated.com/freebooks/filters/Bandwidth_One_Pole.html">
          [12]
        </a>
        , smoothing out high frequency changes while retaining persistent
        gradient directions. Since we know characteristic frequency{" "}
        <span className="katex">
          <math xmlns="http://www.w3.org/1998/Math/MathML">
            <mrow>
              <mi>ω</mi>
            </mrow>
          </math>
        </span>{" "}
        is approximately inversely proportional to memory{" "}
        <span className="katex">
          <math xmlns="http://www.w3.org/1998/Math/MathML">
            <mrow>
              <mi>τ</mi>
            </mrow>
          </math>
        </span>{" "}
        (i.e. wavelength), we adopt a logarithmic scale.
      </p>

      <div className="article-equation">
        <span className="katex">
          <math xmlns="http://www.w3.org/1998/Math/MathML" display="block">
            <semantics>
              <mrow>
                <mi>ω</mi>
                <mo>≈</mo>
                <mstyle scriptlevel={0} displaystyle="true">
                  <mfrac>
                    <mn>1</mn>
                    <mi>τ</mi>
                  </mfrac>
                </mstyle>
              </mrow>
              <annotation encoding="application/x-tex">
                {String.raw`\omega \approx\dfrac{1}{\tau}`}
              </annotation>
            </semantics>
          </math>
        </span>
      </div>

      <p>
        However, mean age alone does not capture the expressivity allowed by
        multiple EMA buffers. As discussed in AdEMAMix{" "}
        <a href="https://arxiv.org/html/2409.03137">[2]</a>, an EMA mixture can
        give substantial weight to the newest gradients while retaining a long
        tail of older gradients. The example below shows how two memory profiles
        can have the same mean age but have vastly different gradient ages
        present:
      </p>

      <div
        className="article-table"
        tabIndex={0}
        role="region"
        aria-label="EMA memory comparison"
      >
        <table>
          <thead>
            <tr>
              <th scope="col">Memory</th>
              <th scope="col">Mean age</th>
              <th scope="col">Weight on the newest gradient</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Single EMA with β = 0.95</td>
              <td>19 steps</td>
              <td>5%</td>
            </tr>
            <tr>
              <td>Equal mixture of EMAs with mean ages 3 and 35</td>
              <td>19 steps</td>
              <td>≈13.9%</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p>
        We suspect that combining very distinct timescales at each training step
        helps reduce recurring errors, including oscillations at the edge of
        stability. This is loosely analogous to Richardson extrapolation{" "}
        <a href="https://personal.math.ubc.ca/~israel/m215/rich/rich.html">
          [13]
        </a>
        , which combines estimates at different step sizes to remove predictable
        error. Our mechanism is more closely associated with the idea of
        multi-timescale temporal filtering, however we presume it goes beyond
        this as it retains a stable advantage over normal single EMA Muon even
        with larger batch size. For related mathematical background on
        stochastic momentum dynamics, see Li, Tai, and E (2019).{" "}
        <a href="https://www.jmlr.org/papers/v20/17-526.html">[18]</a>
      </p>

      <h2 id="annealing-momentum">Annealing momentum</h2>

      <p>We also observe substantial gains from annealing momentum, and see a step-function improvement over configurations that kept the mixture weights fixed. <a href="https://github.com/jacknzheng/kmaxwell-sota/blob/master/records/track_3_optimization/results/20260826_kmaxwell_3160/README.md">[14]</a> We suspect that longer memory helps maintain persistent gradient directions during the extended <em>transient phase</em>, when training is still making broad progress. Shorter memory may then improve responsiveness during the <em>late-stage convergence phase</em>, when the optimizer needs to adapt quickly to oscillatory changes in gradient direction. <a href="https://proceedings.mlr.press/v28/sutskever13.html">[15]</a></p>

      <p>
        Another possible explanation is that long momentum memory becomes less
        useful late in training as retaining older gradient directions can delay
        the optimizer’s response to changes in the loss landscape. Shortening
        that memory may improve responsiveness, although it also reduces noise
        smoothing. Optimizer families such as RMSProp and ADAM, attempt to solve
        related problems by adjusting updates responsively, using running
        squared-gradient estimates to scale updates. This changes the effective
        learning rate of each component, potentially slowing convergence when
        gradient norm grows large - which is likely to occur when training at
        the edge of stability. On the other hand, K-Maxwell instead adjusts how
        much gradient history contributes to momentum, which appears to strictly
        improve convergence in our experiments.
      </p>

      <h2 id="extending-to-larger-batch-sizes">
        Extending to larger batch sizes
      </h2>

      <p>
        We also varied batch size in matched continuation experiments and found
        that K-Maxwell’s advantage remains robust at larger batch sizes, while
        Bi-Maxwell’s performance approaches the control: Muon with momentum
        turned off (µ = 0). Ordinary single-EMA Muon (µ = 0.95) is included as a
        separate comparison. We suspect this reflects a shift in momentum’s role
        as larger batches make gradients less noisy. Recent work on{" "}
        <em>batch sharpness</em>, which describes the curvature encountered
        along each mini-batch’s gradient direction, finds that momentum imposes
        a tighter stability constraint at small batch sizes. At larger batch
        sizes, training approaches the optimizer’s deterministic stability
        boundary, that is the limit associated with full-batch gradients,
        allowing it to reach sharper regions than in the small-batch regime,
        which allows us to continue to converge despite high curvature.{" "}
        <a href="https://arxiv.org/html/2604.14108v1">[17]</a>
        We hypothesize that K-Maxwell retains its advantage at larger batch
        sizes by extending this effect to even higher curvature regions.
      </p>

      <BatchFigure />

      <p>
        A related explanation is that K-Maxwell’s momentum annealing becomes
        more useful as the balance shifts from mostly gradient noise to
        predominately oscillations caused by curvature, causing us to overshoot
        along steep directions. Annealing the mixture may help K-Maxwell adapt
        to this shift more effectively than a fixed momentum mix such as in
        Bi-Maxwell.
      </p>

      <h2 id="limitations">Limitations</h2>

      <p>
        K-Maxwell has a substantial memory cost at larger model sizes as it
        stores seven additional EMA buffers per parameter that it is applied to.
        This can become prohibitively expensive at the trillion-parameter scale.
        We are actively working on momentum approaches that use less memory.
      </p>

      <h2 id="conclusion">Conclusion</h2>
      <p>By extending single EMA and Bi-Maxwell momentum, K-Maxwell shows that mixing multiple momentum timescales and annealing their mixture during training can speed up pre-training convergence. Its robustness at larger batch sizes also suggests that these improvements extend beyond simply dampening stochastic gradient noise. We presume the advantage comes from maintaining a longer tail of gradient history and adapting how that history is weighted during training.</p>
      <p>Many open questions remain about why temporal filtering improves optimization, and through what mechanism mixed EMA momentum does this. We believe understanding these mechanisms could help us design more effective, memory-efficient momentum methods.</p>

      <h2 id="acknowledgements">Acknowledgements</h2>

      <p>
        Thank you to <a href="https://jhong21.com/">Jerry Hong</a> for assisting
        with this project. Baseline implementations and their contributors are
        credited in the linked experiment reports.
      </p>

      <h2 id="references">References</h2>

      <p className="article-reference" id="ref-1">
        [1] Kingma, D. P., & Ba, J. (2015).{" "}
        <a href="https://arxiv.org/abs/1412.6980">
          <em>Adam: A method for stochastic optimization</em>
        </a>
        . International Conference on Learning Representations.
      </p>

      <p className="article-reference" id="ref-2">
        [2] Pagliardini, M., Ablin, P., & Grangier, D. (2024).{" "}
        <a href="https://arxiv.org/html/2409.03137">
          <em>The AdEMAMix optimizer: Better, faster, older</em>
        </a>
        . arXiv.
      </p>

      <p className="article-reference" id="ref-3">
        [3] jacknzheng. (2026c, August 27).{" "}
        <a href="https://github.com/KellerJordan/modded-nanogpt/pull/357">
          <em>
            Track 3: Annealed K-Maxwell momentum on tuned Muon—3160 steps (n=8)
          </em>
        </a>{" "}
        [Pull request #357]. GitHub.
      </p>

      <p className="article-reference" id="ref-4">
        [4] jacknzheng. (2026d, August 28).{" "}
        <a href="https://github.com/KellerJordan/modded-nanogpt/pull/359">
          <em>Track 3: K-Maxwell on MuonH fast-slow decay, 3065 steps (n=8)</em>
        </a>{" "}
        [Pull request #359]. GitHub.
      </p>

      <p className="article-reference" id="ref-5">
        [5] jacknzheng. (2026a).{" "}
        <a href="https://github.com/jacknzheng/kmaxwell-sota/tree/track3-kmaxwell-sota/records/track_3_optimization/results/20260824_kmaxwell_2680">
          <em>
            Record: Track 3 optimization—Frozen K-Maxwell momentum on
            SOAP-CWD—2680 steps (n=8)
          </em>
        </a>{" "}
        [Experiment report]. GitHub.
      </p>

      <p className="article-reference" id="ref-6">
        [6] Vyas, N., Morwani, D., Zhao, R., Kwun, M., Shapira, I.,
        Brandfonbrener, D., Janson, L., & Kakade, S. (2024).{" "}
        <a href="https://arxiv.org/abs/2409.11321">
          <em>SOAP: Improving and stabilizing Shampoo using Adam</em>
        </a>
        . arXiv.
      </p>

      <p className="article-reference" id="ref-7">
        [7] Goh, G. (2017).{" "}
        <a href="https://distill.pub/2017/momentum/">
          Why momentum really works
        </a>
        . <em>Distill, 2</em>(4), Article e6.{" "}
        <a href="https://doi.org/10.23915/distill.00006">
          doi:10.23915/distill.00006
        </a>
      </p>

      <p className="article-reference" id="ref-8">
        [8] Polyak, B. T. (1964).{" "}
        <a href="https://doi.org/10.1016/0041-5553%2864%2990137-5">
          Some methods of speeding up the convergence of iteration methods
        </a>
        . <em>USSR Computational Mathematics and Mathematical Physics, 4</em>
        (5), 1–17.
      </p>

      <p className="article-reference" id="ref-9">
        [9] Cohen, J. M., Kaur, S., Li, Y., Kolter, J. Z., & Talwalkar, A.
        (2021).{" "}
        <a href="https://arxiv.org/abs/2103.00065">
          <em>
            Gradient descent on neural networks typically occurs at the edge of
            stability
          </em>
        </a>
        . International Conference on Learning Representations.
      </p>

      <p className="article-reference" id="ref-10">
        [10] Hu, Y., Xiang, H., Gong, X., & Yu, H. (2026).{" "}
        <a href="https://arxiv.org/abs/2608.22994">
          <em>A physical response-and-memory model for Muon optimization</em>
        </a>
        . arXiv.
      </p>

      <p className="article-reference" id="ref-11">
        [11] jacknzheng. (2026e).{" "}
        <a href="https://github.com/jacknzheng/kmaxwell-sota/blob/master/records/track_3_optimization/results/20260826_kmaxwell_3160/train_gpt_kmaxwell_anneal.py">
          <em>train_gpt_kmaxwell_anneal.py</em>
        </a>{" "}
        [Python source code]. GitHub.
      </p>

      <p className="article-reference" id="ref-12">
        [12] Smith, J. O., III. (2007).{" "}
        <a href="https://www.dsprelated.com/freebooks/filters/Bandwidth_One_Pole.html">
          <em>Introduction to digital filters: With audio applications</em>
        </a>
        . W3K Publishing.
      </p>

      <p className="article-reference" id="ref-13">
        [13] Israel, R. (2002, January 29).{" "}
        <a href="https://personal.math.ubc.ca/~israel/m215/rich/rich.html">
          <em>Richardson extrapolation</em>
        </a>
        . University of British Columbia.
      </p>

      <p className="article-reference" id="ref-14">
        [14] jacknzheng. (2026b).{" "}
        <a href="https://github.com/jacknzheng/kmaxwell-sota/blob/master/records/track_3_optimization/results/20260826_kmaxwell_3160/README.md">
          <em>
            Record: Track 3 optimization—K-Maxwell annealed momentum on the
            tuned Muon baseline—3160 steps (n=8)
          </em>
        </a>{" "}
        [Experiment report]. GitHub.
      </p>

      <p className="article-reference" id="ref-15">
        [15] Sutskever, I., Martens, J., Dahl, G., & Hinton, G. (2013).{" "}
        <a href="https://proceedings.mlr.press/v28/sutskever13.html">
          On the importance of initialization and momentum in deep learning
        </a>
        . In S. Dasgupta & D. McAllester (Eds.),{" "}
        <em>
          Proceedings of the 30th International Conference on Machine Learning
        </em>{" "}
        (Vol. 28, pp. 1139–1147). PMLR.
      </p>

      <p className="article-reference" id="ref-16">
        [16] Hinton, G., Srivastava, N., & Swersky, K. (n.d.).{" "}
        <a href="https://www.cs.toronto.edu/~tijmen/csc321/slides/lecture_slides_lec6.pdf#page=29">
          <em>
            Neural networks for machine learning: Lecture 6e—RMSProp: Divide the
            gradient by a running average of its recent magnitude
          </em>
        </a>{" "}
        [Lecture slides]. University of Toronto.
      </p>

      <p className="article-reference" id="ref-17">
        [17] Andreyev, A., Ananthkumar, A., Walden, M., Poggio, T., &
        Beneventano, P. (2026).{" "}
        <a href="https://arxiv.org/html/2604.14108v1">
          <em>
            Momentum further constrains sharpness at the edge of stochastic
            stability
          </em>
        </a>
        . arXiv.
      </p>

      <p className="article-reference" id="ref-18">
        [18] Li, Q., Tai, C., &amp; E, W. (2019).{" "}
        <a href="https://www.jmlr.org/papers/v20/17-526.html">
          <em>
            Stochastic modified equations and dynamics of stochastic gradient
            algorithms I: Mathematical foundations
          </em>
        </a>
        . Journal of Machine Learning Research, 20(40), 1–47.
      </p>

      <p className="article-reference" id="ref-19">
        [19] Cohen, J., Damian, A., Talwalkar, A., Kolter, J. Z., & Lee, J. D.
        (n.d.).{" "}
        <a href="https://centralflows.github.io/part1/">
          <em>Part I: How does gradient descent work?</em>
        </a>{" "}
        Understanding Optimization in Deep Learning with Central Flows
        [Companion website].
      </p>
      <h2 id="appendix">Appendix: Experiment results</h2>
      <div
        className="article-table"
        tabIndex={0}
        role="region"
        aria-label="K-Maxwell experiment results"
      >
        <table>
          <thead>
            <tr>
              <th scope="col">Configuration and source</th>
              <th scope="col">Baseline → K-Maxwell steps</th>
              <th scope="col">Reduction</th>
              <th scope="col">Runs and reported mean loss</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                Tuned Muon + auxiliary AdamW; submission #357{" "}
                <a href="https://github.com/KellerJordan/modded-nanogpt/pull/357">
                  [3]
                </a>
              </td>
              <td>3250 → 3160</td>
              <td>90 steps; 2.77%</td>
              <td>8 seeds; 3.27794</td>
            </tr>
            <tr>
              <td>
                MuonH fast-slow decay; submission #359{" "}
                <a href="https://github.com/KellerJordan/modded-nanogpt/pull/359">
                  [4]
                </a>
              </td>
              <td>3125 → 3065</td>
              <td>60 steps; 1.92%</td>
              <td>8 seeds; 3.27833</td>
            </tr>
            <tr>
              <td>
                SOAP-Muon + Tail-EMA + RowFloor + CWD; companion report{" "}
                <a href="https://github.com/jacknzheng/kmaxwell-sota/tree/track3-kmaxwell-sota/records/track_3_optimization/results/20260824_kmaxwell_2680">
                  [5]
                </a>
              </td>
              <td>2690 → 2680</td>
              <td>10 steps; 0.37%</td>
              <td>8 seeds; 3.27847 using Tail-EMA evaluation</td>
            </tr>
          </tbody>
        </table>
      </div>

    </>
  );
}
