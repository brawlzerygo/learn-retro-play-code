--ビッグ・シールド・ガードナー
--Big Shield Gardna
--Learn Retro goat version (ported from the Edison version, 2026-12-02; the goatformat.com rulings say the same): if Book of Moon is chained to a Spell that targets only this face-up card, it still negates that Spell when the Spell resolves (and turns face-up Defense Position), per the Edison rulings archive.
local s,id=GetID()
function s.initial_effect(c)
	--Change this card to face-up Defense Position, and if you do, negate the activation
	local e1=Effect.CreateEffect(c)
	e1:SetDescription(aux.Stringid(id,0))
	e1:SetCategory(CATEGORY_POSITION+CATEGORY_NEGATE)
	e1:SetType(EFFECT_TYPE_QUICK_F)
	e1:SetProperty(EFFECT_FLAG_DAMAGE_STEP+EFFECT_FLAG_DAMAGE_CAL+EFFECT_FLAG_SET_AVAILABLE)
	e1:SetCode(EVENT_CHAINING)
	e1:SetRange(LOCATION_MZONE)
	e1:SetCondition(s.negcon)
	e1:SetTarget(s.negtg)
	e1:SetOperation(s.negop)
	c:RegisterEffect(e1)
	--If this card is attacked, change it to Attack Position at the end End of the Damage Step
	local e2=Effect.CreateEffect(c)
	e2:SetType(EFFECT_TYPE_SINGLE+EFFECT_TYPE_CONTINUOUS)
	e2:SetCode(EVENT_DAMAGE_STEP_END)
	e2:SetOperation(s.posop)
	c:RegisterEffect(e2)
	--Edison: a Spell that targeted it while face-up, after it was flipped face-down in response (Book of Moon)
	local e3=Effect.CreateEffect(c)
	e3:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
	e3:SetCode(EVENT_CHAINING)
	e3:SetRange(LOCATION_MZONE)
	e3:SetOperation(s.markop)
	c:RegisterEffect(e3)
end
function s.spelltgonly(c,ev,re)
	if not (re:IsSpellEffect() and re:IsHasType(EFFECT_TYPE_ACTIVATE) and re:IsHasProperty(EFFECT_FLAG_CARD_TARGET)) then return false end
	local tg=Duel.GetChainInfo(ev,CHAININFO_TARGET_CARDS)
	return tg and #tg==1 and tg:GetFirst()==c
end
function s.markop(e,tp,eg,ep,ev,re,r,rp)
	local c=e:GetHandler()
	if not (c:IsFaceup() and s.spelltgonly(c,ev,re)) then return end
	--watch that chain link resolve (a duel effect, so it still works once this card is face-down)
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
	e1:SetCode(EVENT_CHAIN_SOLVING)
	e1:SetLabel(ev,c:GetFieldID())
	e1:SetCondition(s.latecon)
	e1:SetOperation(s.lateop)
	e1:SetReset(RESET_CHAIN)
	Duel.RegisterEffect(e1,c:GetControler())
end
function s.latecon(e,tp,eg,ep,ev,re,r,rp)
	local c=e:GetOwner()
	local lev,fid=e:GetLabel()
	return ev==lev and c:IsLocation(LOCATION_MZONE) and c:IsFacedown() and c:GetFieldID()==fid
		and s.spelltgonly(c,ev,re) and Duel.IsChainDisablable(ev)
end
function s.lateop(e,tp,eg,ep,ev,re,r,rp)
	local c=e:GetOwner()
	Duel.Hint(HINT_CARD,0,id)
	if Duel.ChangePosition(c,POS_FACEUP_DEFENSE)~=0 then Duel.NegateEffect(ev) end
end
function s.negcon(e,tp,eg,ep,ev,re,r,rp)
	if not (re:IsSpellEffect() and re:IsHasType(EFFECT_TYPE_ACTIVATE) and re:IsHasProperty(EFFECT_FLAG_CARD_TARGET)) then return false end
	local c=e:GetHandler()
	local tg=Duel.GetChainInfo(ev,CHAININFO_TARGET_CARDS)
	return tg and #tg==1 and tg:GetFirst()==c and c:IsFacedown()
end
function s.negtg(e,tp,eg,ep,ev,re,r,rp,chk)
	if chk==0 then return true end
	Duel.SetOperationInfo(0,CATEGORY_POSITION,e:GetHandler(),1,tp,POS_FACEUP_DEFENSE)
	Duel.SetOperationInfo(0,CATEGORY_NEGATE,eg,1,tp,0)
end
function s.negop(e,tp,eg,ep,ev,re,r,rp)
	local c=e:GetHandler()
	if c:IsRelateToEffect(e) and Duel.ChangePosition(c,POS_FACEUP_DEFENSE) then
		Duel.NegateActivation(ev)
	end
end
function s.posop(e,tp,eg,ep,ev,re,r,rp)
	local c=e:GetHandler()
	if c==Duel.GetAttackTarget() and c:IsDefensePos() and c:IsRelateToBattle() then
		Duel.ChangePosition(c,POS_FACEUP_ATTACK)
	end
end